import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'http';
import request from 'supertest';
import WebSocket from 'ws';
import { createApp } from '../app.js';
import { attachAllWebSockets } from '../ws/WebSocketRouter.js';
import type { DebugServerMessage, WSServerMessage } from '@devspace/shared';

describe('DevSpace Backend API & Execution Engine', () => {
  const app = createApp();
  let server: http.Server;
  let port: number;

  beforeAll(async () => {
    server = http.createServer(app);
    attachAllWebSockets(server);
    await new Promise<void>((resolve) => {
      server.listen(0, () => {
        const addr = server.address();
        port = typeof addr === 'object' && addr ? addr.port : 0;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('GET /api/health returns runtime capabilities', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.capabilities).toBeDefined();
    expect(res.body.capabilities.javaVersion).toBeTruthy();
  });

  it('GET /api/templates returns all registered templates', async () => {
    const res = await request(app).get('/api/templates');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.templates)).toBe(true);
    expect(res.body.templates.length).toBeGreaterThanOrEqual(5);
  });

  it('compiles and executes Java 21 code with stdin', async () => {
    const res = await request(app)
      .post('/api/execute')
      .send({
        action: 'run',
        buildTool: 'javac',
        stdin: 'DevSpace\n42',
        files: [
          {
            path: 'src/Main.java',
            content: `import java.util.*;
public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String name = sc.nextLine();
        int num = sc.nextInt();
        System.out.println("Hello " + name + " #" + (num * 2));
    }
}`,
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.metrics.exitCode).toBe(0);
    expect(res.body.stdout).toContain('Hello DevSpace #84');
  });

  it('returns structured compiler diagnostics on syntax errors', async () => {
    const res = await request(app)
      .post('/api/execute')
      .send({
        action: 'compile',
        buildTool: 'javac',
        files: [
          {
            path: 'src/Main.java',
            content: `public class Main {
    public static void main(String[] args) {
        int x = "broken"
    }
}`,
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.metrics.exitCode).not.toBe(0);
    expect(res.body.diagnostics.length).toBeGreaterThan(0);
    expect(res.body.diagnostics[0].file).toContain('Main.java');
  });

  it('enforces execution timeout on infinite loops', async () => {
    const res = await request(app)
      .post('/api/execute')
      .send({
        action: 'run',
        buildTool: 'javac',
        timeoutMs: 1500,
        files: [
          {
            path: 'src/Main.java',
            content: `public class Main {
    public static void main(String[] args) throws Exception {
        while (true) { Thread.sleep(100); }
    }
}`,
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.metrics.timedOut).toBe(true);
  });

  it('rejects forbidden Maven plugins in pom.xml', async () => {
    const res = await request(app)
      .post('/api/execute')
      .send({
        action: 'mvn-compile',
        buildTool: 'maven',
        files: [
          {
            path: 'pom.xml',
            content: '<project><build><plugins><plugin><artifactId>exec-maven-plugin</artifactId></plugin></plugins></build></project>',
          },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('exec-maven-plugin');
  });

  it('rejects unsafe characters in testFilter to prevent command injection', async () => {
    const res = await request(app)
      .post('/api/execute')
      .send({
        action: 'mvn-test',
        buildTool: 'maven',
        testFilter: 'LoginTest; whoami',
        files: [{ path: 'pom.xml', content: '<project></project>' }],
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Invalid test filter');
  });

  it('blocks SSRF targets in /api/proxy (loopback, private IPs, metadata)', async () => {
    const blockedUrls = [
      'http://127.0.0.1:4000/api/health',
      'http://localhost:4000/api/health',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.1/internal',
      'http://192.168.1.1/admin',
    ];
    for (const url of blockedUrls) {
      const res = await request(app).post('/api/proxy').send({ method: 'GET', url });
      expect(res.status).toBe(403);
      expect(res.body.error).toContain('SSRF');
    }
  });

  it('supports interactive stdin and process termination over WebSocket', async () => {
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/execute`);
      let stdout = '';

      ws.on('open', () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            action: 'run',
            buildTool: 'javac',
            files: [
              {
                path: 'src/Main.java',
                content: `import java.io.*;
public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        System.out.println("READY");
        System.out.flush();
        String line = br.readLine();
        System.out.println("ECHO:" + line);
    }
}`,
              },
            ],
          })
        );
      });

      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as WSServerMessage;
        if (msg.type === 'stdout') {
          stdout += msg.data;
          if (stdout.includes('READY') && !stdout.includes('ECHO:')) {
            ws.send(JSON.stringify({ type: 'stdin', data: 'InteractiveInput\n' }));
          }
        } else if (msg.type === 'exit') {
          try {
            expect(stdout).toContain('ECHO:InteractiveInput');
            expect(msg.metrics.exitCode).toBe(0);
            ws.close();
            resolve();
          } catch (err) {
            ws.close();
            reject(err);
          }
        } else if (msg.type === 'error') {
          ws.close();
          reject(new Error(msg.message));
        }
      });

      ws.on('error', reject);
    });
  });

  it('can kill a running process over WebSocket', async () => {
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/execute`);
      let sentKill = false;

      ws.on('open', () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            action: 'run',
            buildTool: 'javac',
            files: [
              {
                path: 'src/Main.java',
                content: `public class Main {
    public static void main(String[] args) throws Exception {
        System.out.println("STARTED_LOOP");
        System.out.flush();
        while (true) { Thread.sleep(200); }
    }
}`,
              },
            ],
          })
        );
      });

      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as WSServerMessage;
        if (msg.type === 'stdout' && msg.data.includes('STARTED_LOOP') && !sentKill) {
          sentKill = true;
          ws.send(JSON.stringify({ type: 'kill' }));
        } else if (msg.type === 'exit') {
          try {
            expect(msg.metrics.killed).toBe(true);
            ws.close();
            resolve();
          } catch (err) {
            ws.close();
            reject(err);
          }
        }
      });

      ws.on('error', reject);
    });
  });

  it('POST /api/lsp/analyze returns real javac diagnostics and project source roots', async () => {
    const res = await request(app)
      .post('/api/lsp/analyze')
      .send({
        files: [
          {
            path: 'src/Main.java',
            content: `public class Main {
    public static void main(String[] args) {
        int a = "wrong_type";
    }
}`,
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.sourceRoots).toContain('src');
    expect(res.body.diagnostics.length).toBeGreaterThan(0);
    expect(res.body.diagnostics[0].file).toContain('Main.java');
    expect(res.body.lsp.jdbAvailable).toBe(true);
  });

  it('runs a real JDWP/jdb debug session: breakpoint hit, local variable inspection, step-over, eval watch, and stack frames', async () => {
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/debug`);
      let pauseCount = 0;
      let sawWatch = false;
      let sawStep = false;

      ws.on('open', () => {
        ws.send(
          JSON.stringify({
            type: 'launch',
            files: [
              {
                path: 'src/Main.java',
                content: `public class Main {
    static int compute(int a, int b) {
        int sum = a + b;
        int doubled = sum * 2;
        return doubled;
    }
    public static void main(String[] args) {
        int result = compute(10, 15);
        System.out.println("RESULT=" + result);
    }
}`,
              },
            ],
            breakpoints: [{ file: 'src/Main.java', line: 4 }],
          })
        );
      });

      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as DebugServerMessage;
        if (msg.type === 'paused') {
          pauseCount++;
          if (pauseCount === 1) {
            try {
              expect(msg.reason).toBe('breakpoint');
              expect(msg.line).toBe(4);
              expect(msg.methodName).toBe('compute');
              expect(msg.frames.length).toBeGreaterThanOrEqual(2);
              expect(msg.frames[0].methodName).toBe('compute');
              expect(msg.frames[1].methodName).toBe('main');
              const sumVar = msg.variables.find((v) => v.name === 'sum');
              expect(sumVar?.value).toBe('25');
              // Evaluate watch expression on real JVM
              ws.send(JSON.stringify({ type: 'evaluate', expression: 'sum * 3' }));
            } catch (err) {
              ws.close();
              reject(err);
            }
          } else if (pauseCount === 2) {
            try {
              sawStep = true;
              expect(msg.line).toBe(5);
              const doubledVar = msg.variables.find((v) => v.name === 'doubled');
              expect(doubledVar?.value).toBe('50');
              ws.send(JSON.stringify({ type: 'continue' }));
            } catch (err) {
              ws.close();
              reject(err);
            }
          }
        } else if (msg.type === 'evaluated') {
          try {
            sawWatch = true;
            expect(msg.result.value).toBe('75');
            // Step over to line 5
            ws.send(JSON.stringify({ type: 'step-over' }));
          } catch (err) {
            ws.close();
            reject(err);
          }
        } else if (msg.type === 'terminated') {
          try {
            expect(sawWatch).toBe(true);
            expect(sawStep).toBe(true);
            ws.close();
            resolve();
          } catch (err) {
            ws.close();
            reject(err);
          }
        } else if (msg.type === 'error') {
          ws.close();
          reject(new Error(msg.message));
        }
      });

      ws.on('error', reject);
    });
  });

  it('handles multi-file breakpoints, array evaluation, and NullPointerException in JDWP debugger', async () => {
    const { JavaDebugSession } = await import('../debug/JavaDebugSession.js');

    // Multi-file breakpoint + array eval
    await new Promise<void>((resolve, reject) => {
      let sawHelperFrame = false;
      let sawArrayEval = false;
      let terminatedCount = 0;

      const dbg = new JavaDebugSession({
        onMessage: (msg) => {
          if (msg.type === 'paused') {
            if (msg.file === 'src/Helper.java') {
              sawHelperFrame = msg.frames.some((f) => f.className === 'Helper') &&
                msg.frames.some((f) => f.className === 'Main');
              void dbg.evaluate('arr[1]');
            } else {
              dbg.continue();
            }
          } else if (msg.type === 'evaluated') {
            sawArrayEval = msg.result.value === '20';
            dbg.continue();
          } else if (msg.type === 'terminated') {
            terminatedCount++;
            try {
              expect(sawHelperFrame).toBe(true);
              expect(sawArrayEval).toBe(true);
              expect(terminatedCount).toBe(1);
              resolve();
            } catch (err) {
              reject(err);
            }
          } else if (msg.type === 'error') {
            reject(new Error(msg.message));
          }
        },
      });

      void dbg.launch({
        files: [
          {
            path: 'src/Helper.java',
            content: `public class Helper {\n  public static int sum(int[] arr) {\n    int s = 0;\n    for (int v : arr) s += v;\n    return s;\n  }\n}`,
          },
          {
            path: 'src/Main.java',
            content: `public class Main {\n  public static void main(String[] args) {\n    int[] nums = {10, 20, 30};\n    System.out.println(Helper.sum(nums));\n  }\n}`,
          },
        ],
        breakpoints: [{ file: 'src/Helper.java', line: 4 }],
      });
    });

    // NullPointerException pauses and terminates cleanly with single terminated event
    await new Promise<void>((resolve) => {
      let pausedOnNpe = false;
      let terminatedCount = 0;
      const dbg = new JavaDebugSession({
        onMessage: (msg) => {
          if (msg.type === 'paused') {
            pausedOnNpe = msg.line === 4;
            dbg.stop();
          } else if (msg.type === 'terminated') {
            terminatedCount++;
            expect(pausedOnNpe).toBe(true);
            expect(terminatedCount).toBe(1);
            resolve();
          }
        },
      });
      void dbg.launch({
        files: [
          {
            path: 'src/Main.java',
            content: `public class Main {\n  public static void main(String[] args) {\n    String s = null;\n    System.out.println(s.length());\n  }\n}`,
          },
        ],
        breakpoints: [],
      });
    });
  });

  it('isolates 6 concurrent Java 21 executions cleanly', async () => {
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        request(app)
          .post('/api/execute')
          .send({
            action: 'run',
            buildTool: 'javac',
            files: [
              {
                path: 'src/Main.java',
                content: `public class Main { public static void main(String[] a) { System.out.println("CONC_${i}=" + (${i} * 7)); } }`,
              },
            ],
          })
      )
    );

    results.forEach((res, i) => {
      expect(res.status).toBe(200);
      expect(res.body.metrics.exitCode).toBe(0);
      expect(res.body.stdout).toContain(`CONC_${i}=${i * 7}`);
    });
  });

  it('rejects malformed execution payloads and command injection in mainClass', async () => {
    const malformed = await request(app).post('/api/execute').send({ action: 'invalid', files: [] });
    expect(malformed.status).toBe(400);

    const injection = await request(app)
      .post('/api/execute')
      .send({
        action: 'run',
        buildTool: 'javac',
        mainClass: 'Main; whoami',
        files: [{ path: 'src/Main.java', content: 'public class Main { public static void main(String[] a) {} }' }],
      });
    expect(injection.status).toBe(400);
    expect(injection.body.error).toContain('Invalid main class');
  });

  it('terminates processes that exceed the 1 MB output cap', async () => {
    const res = await request(app)
      .post('/api/execute')
      .send({
        action: 'run',
        buildTool: 'javac',
        timeoutMs: 8000,
        files: [
          {
            path: 'src/Main.java',
            content: `public class Main {
    public static void main(String[] args) {
        String line = "A".repeat(1024);
        while (true) System.out.println(line);
    }
}`,
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.metrics.killed).toBe(true);
    expect(res.body.stderr).toContain('Output limit exceeded');
  });
});
