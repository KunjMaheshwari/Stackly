export interface ServerHealth {
  status: string;
  service: string;
  activeJobs: number;
  capabilities: {
    activeMode: 'docker' | 'local';
    dockerAvailable: boolean;
    dockerImageAvailable: boolean;
    javaVersion: string | null;
    mavenVersion: string | null;
    gradleVersion: string | null;
  };
}

export async function fetchServerHealth(): Promise<ServerHealth | null> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return null;
    return (await res.json()) as ServerHealth;
  } catch {
    return null;
  }
}

export function getExecutionWebSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/execute`;
}

export interface ApiProxyRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers?: Record<string, string>;
  body?: string;
}

export interface ApiProxyResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  durationMs: number;
}

export async function sendApiProxyRequest(payload: ApiProxyRequest): Promise<ApiProxyResponse> {
  const res = await fetch('/api/proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as ApiProxyResponse;
}
