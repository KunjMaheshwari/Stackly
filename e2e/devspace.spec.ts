import { test, expect } from '@playwright/test';
import fs from 'fs';
import os from 'os';
import path from 'path';

test.describe('DevSpace IDE — Live Browser QA & Persistence', () => {
  test('Task 1: Dashboard, Monaco Editor, multi-tabs, explorer ops, interactive stdin, templates, theme & shortcuts', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    // 1 & 2. Dashboard loads with Stackly branding, title, loaded logo, and all 3 workspace cards
    await page.goto('/');
    await expect(page).toHaveTitle(/Stackly/);
    const logoImg = page.locator('img[src="/brand/stackly-logo.png"]');
    await expect(logoImg).toBeVisible();
    const logoLoaded = await logoImg.evaluate(
      (img: HTMLImageElement) => img.complete && img.naturalWidth > 0
    );
    expect(logoLoaded).toBe(true);
    await expect(
      page.getByText('Your Personal Engineering Workspace', { exact: true })
    ).toBeVisible();
    await expect(page.getByTestId('workspace-card-dsa')).toBeVisible();
    await expect(page.getByTestId('workspace-card-ui-testing')).toBeVisible();
    await expect(page.getByTestId('workspace-card-api-testing')).toBeVisible();

    // 14. Theme switching (default dark -> light -> dark)
    const isDarkInitially = await page.evaluate(() =>
      document.documentElement.classList.contains('dark')
    );
    expect(isDarkInitially).toBe(true);
    await page.getByLabel('Toggle theme').click();
    expect(
      await page.evaluate(() => document.documentElement.classList.contains('dark'))
    ).toBe(false);
    await page.getByLabel('Toggle theme').click();
    expect(
      await page.evaluate(() => document.documentElement.classList.contains('dark'))
    ).toBe(true);

    // 3. Open DSA workspace
    await page.getByTestId('new-project-dsa').click();
    await page.getByRole('button', { name: /Create Project/i }).click();
    await expect(page.getByTestId('file-node-src/Main.java')).toBeVisible();

    // 4. Monaco Editor loads
    const monaco = page.locator('.monaco-editor').first();
    await expect(monaco).toBeVisible({ timeout: 15_000 });

    // 5. Type / edit Java code in Monaco Editor (interactive stdin program)
    const interactiveCode = `import java.io.*;
public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        System.out.println("PROMPT_READY");
        System.out.flush();
        String name = br.readLine();
        System.out.println("GREETING:" + name);
    }
}`;
    await monaco.click();
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
    await page.keyboard.press('Backspace');
    await page.keyboard.insertText(interactiveCode);

    // 6 & 7. File explorer operations: create file, create folder, verify multiple tabs, rename, delete
    await page.getByTestId('btn-new-file').click();
    const createInput = page.locator('form input[type="text"]').first();
    await createInput.fill('src/TempHelper.java');
    await createInput.press('Enter');
    await expect(page.getByTestId('file-node-src/TempHelper.java')).toBeVisible();

    // Verify multiple tabs exist (Main.java and TempHelper.java)
    await expect(page.locator('div[title="src/Main.java"]')).toBeVisible();
    await expect(page.locator('div[title="src/TempHelper.java"]')).toBeVisible();

    // Create folder
    await page.getByTestId('btn-new-folder').click();
    const folderInput = page.locator('form input[type="text"]').first();
    await folderInput.fill('src/models');
    await folderInput.press('Enter');
    await expect(page.getByText('models', { exact: true })).toBeVisible();

    // Rename TempHelper.java -> RenamedHelper.java
    const tempNode = page.getByTestId('file-node-src/TempHelper.java');
    await tempNode.hover();
    await tempNode.getByTitle('Rename file').click();
    const renameInput = page.locator('form input[type="text"]').first();
    await renameInput.fill('src/RenamedHelper.java');
    await renameInput.press('Enter');
    await expect(page.getByTestId('file-node-src/RenamedHelper.java')).toBeVisible();

    // Delete RenamedHelper.java
    const renamedNode = page.getByTestId('file-node-src/RenamedHelper.java');
    await renamedNode.hover();
    await renamedNode.getByTitle('Delete file').click();
    await expect(page.getByTestId('file-node-src/RenamedHelper.java')).toHaveCount(0);

    // Switch back to Main.java tab
    await page.locator('div[title="src/Main.java"]').click();

    // 8, 9 & 10. Terminal opens, Run executes Java, interactive stdin works, stdout displayed
    await expect(page.getByTestId('xterm-container')).toBeVisible();
    await expect(page.locator('.xterm')).toBeVisible();
    await page.getByTestId('btn-run').click();

    // Wait for stdin input to become enabled (program is running)
    const stdinInput = page.getByTestId('stdin-input');
    await expect(stdinInput).toBeEnabled({ timeout: 15_000 });
    await page.waitForTimeout(800);
    await stdinInput.fill('PlaywrightUser');
    await page.getByTestId('stdin-send').click();

    await page.getByTestId('bottom-tab-output').click();
    await expect(page.getByTestId('output-log')).toContainText('GREETING:PlaywrightUser', {
      timeout: 15_000,
    });

    // 15. Keyboard shortcuts: Command Palette & Quick Open & Save
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
    await expect(page.getByPlaceholder('Type a command...')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByPlaceholder('Type a command...')).toHaveCount(0);

    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+p' : 'Control+p');
    await expect(page.getByPlaceholder('Go to file in project...')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+s' : 'Control+s');
    await expect(page.getByTestId('save-status')).toContainText('Saved');

    // 11. Selenium project generation
    await page.getByTitle('Back to Dashboard').click();
    await page.getByTestId('new-project-ui-testing').click();
    await page.getByRole('button', { name: /Create Project/i }).click();
    await expect(page.getByTestId('file-node-pom.xml')).toBeVisible();
    await expect(page.getByTestId('file-node-testng.xml')).toBeVisible();
    await expect(page.getByTestId('file-node-src/main/java/drivers/DriverFactory.java')).toBeVisible();
    await expect(page.getByTestId('file-node-src/test/java/tests/LoginTest.java')).toBeVisible();

    // 12. Playwright project generation
    await page.getByTitle('Back to Dashboard').click();
    await page.getByTestId('new-project-ui-testing').click();
    await page.getByText('Playwright + Java').click();
    await page.getByRole('button', { name: /Create Project/i }).click();
    await expect(page.getByTestId('file-node-pom.xml')).toBeVisible();
    await expect(page.getByTestId('file-node-src/main/java/base/BaseTest.java')).toBeVisible();
    await expect(page.getByTestId('file-node-src/test/java/tests/LoginTest.java')).toBeVisible();

    // 13. REST Assured project generation
    await page.getByTitle('Back to Dashboard').click();
    await page.getByTestId('new-project-api-testing').click();
    await page.getByRole('button', { name: /Create Project/i }).click();
    await expect(page.getByTestId('file-node-pom.xml')).toBeVisible();
    await expect(page.getByTestId('file-node-src/main/java/endpoints/UserEndpoints.java')).toBeVisible();
    await expect(page.getByTestId('file-node-src/test/java/tests/UserAPITest.java')).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('Task 2: Browser IndexedDB persistence across refresh + ZIP export and import', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('new-project-dsa').click();
    await page.locator('#project-name-input').fill('PersistE2E');
    await page.getByRole('button', { name: /Create Project/i }).click();

    // Create a second Java file
    await page.getByTestId('btn-new-file').click();
    const createInput = page.locator('form input[type="text"]').first();
    await createInput.fill('src/MathUtil.java');
    await createInput.press('Enter');
    await expect(page.getByTestId('file-node-src/MathUtil.java')).toBeVisible();

    // Edit MathUtil.java in Monaco
    const monaco = page.locator('.monaco-editor').first();
    await expect(monaco).toBeVisible({ timeout: 15_000 });
    await monaco.click();
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
    await page.keyboard.press('Backspace');
    await page.keyboard.insertText(
      'public class MathUtil { public static int triple(int x) { return x * 3; } }'
    );

    // Save explicitly and verify Saved indicator
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+s' : 'Control+s');
    await expect(page.getByTestId('save-status')).toContainText('Saved');

    // Export project as ZIP
    const downloadPromise = page.waitForEvent('download');
    await page.getByLabel('Export project as ZIP').click();
    const download = await downloadPromise;
    const zipPath = path.join(os.tmpdir(), `devspace-e2e-${Date.now()}.zip`);
    await download.saveAs(zipPath);
    expect(fs.existsSync(zipPath)).toBe(true);
    expect(fs.statSync(zipPath).size).toBeGreaterThan(100);

    // Hard reload browser to verify IndexedDB persistence
    await page.reload();
    const recentRow = page.getByLabel('Recent Projects').getByText('PersistE2E');
    await expect(recentRow).toBeVisible();

    // Reopen project from Recent Projects table
    await recentRow.click();
    await expect(page.getByTestId('file-node-src/Main.java')).toBeVisible();
    await expect(page.getByTestId('file-node-src/MathUtil.java')).toBeVisible();
    await page.getByTestId('file-node-src/MathUtil.java').click();
    await expect(page.locator('.monaco-editor')).toContainText('return x * 3;');

    // Return to dashboard, delete PersistE2E with confirmation dialog, and re-import from the exported ZIP!
    await page.getByTitle('Back to Dashboard').click();
    await page.getByLabel('Delete PersistE2E').click({ force: true });
    await page.getByTestId('confirm-delete-project').click();
    await expect(page.getByText('PersistE2E')).toHaveCount(0);

    const fileInput = page.locator('input[type="file"][accept=".zip"]');
    await fileInput.setInputFiles(zipPath);

    // Verify imported project opens automatically with both files and exact content
    await expect(page.getByTestId('file-node-src/Main.java')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('file-node-src/MathUtil.java')).toBeVisible();
    await page.getByTestId('file-node-src/MathUtil.java').click();
    await expect(page.locator('.monaco-editor')).toContainText('return x * 3;');

    // Verify Settings modal opens and displays Stackly Settings
    await page.getByLabel('Open workspace settings').click();
    await expect(page.getByRole('dialog', { name: 'Stackly Settings' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Verify responsive laptop viewport (1280x720) has no horizontal overflow
    await page.setViewportSize({ width: 1280, height: 720 });
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasHorizontalOverflow).toBe(false);

    fs.rmSync(zipPath, { force: true });
  });

  test('Task 3: Live browser JDWP debugging workflow (breakpoint, variables, watch, resume)', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('new-project-dsa').click();
    await page.locator('#project-name-input').fill('DebugE2E');
    await page.getByRole('button', { name: /Create Project/i }).click();

    const monaco = page.locator('.monaco-editor').first();
    await expect(monaco).toBeVisible({ timeout: 15_000 });

    const debugCode = `public class Main {
    public static void main(String[] args) {
        int a = 12;
        int b = 30;
        int total = a + b;
        System.out.println("TOTAL=" + total);
    }
}`;
    await monaco.click();
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
    await page.keyboard.press('Backspace');
    await page.evaluate((code) => {
      window.dispatchEvent(new CustomEvent('devspace:insert-code', { detail: code }));
    }, debugCode);
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+s' : 'Control+s');

    // Click line number 6 in Monaco gutter to set breakpoint on System.out.println
    const line6 = page.locator('.line-numbers', { hasText: /^6$/ }).first();
    await expect(line6).toBeVisible();
    await line6.click({ force: true });
    await expect(page.locator('.devspace-breakpoint-glyph')).toBeVisible();

    // Launch JDWP debugger from TopBar
    await page.getByTestId('btn-debug').click();

    // Verify Debug panel pauses at line 6 and displays real local variables
    await expect(page.getByText(/Paused at Main\.main:6/)).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('li', { hasText: 'total' }).filter({ hasText: '42' })).toBeVisible();

    // Add watch expression `total * 2` and verify real JVM evaluation `84`
    await page.getByPlaceholder('Add expression (e.g. sum * 2)').fill('total * 2');
    await page.getByTitle('Add watch expression').click();
    await expect(page.getByText('84', { exact: true })).toBeVisible({ timeout: 10_000 });

    // Continue to completion
    await page.getByTitle('Continue').click();
    await expect(page.getByTestId('debug-panel-launch')).toBeVisible({ timeout: 10_000 });
  });
});
