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

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const WS_BASE = (import.meta.env.VITE_WS_BASE_URL || '').replace(/\/+$/, '');

export async function fetchServerHealth(): Promise<ServerHealth | null> {
  try {
    const res = await fetch(`${API_BASE}/api/health`);
    if (!res.ok) return null;
    return (await res.json()) as ServerHealth;
  } catch {
    return null;
  }
}

export function getExecutionWebSocketUrl(): string {
  if (WS_BASE) return `${WS_BASE}/ws/execute`;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/execute`;
}

export function getDebugWebSocketUrl(): string {
  if (WS_BASE) return `${WS_BASE}/ws/debug`;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/debug`;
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
  const res = await fetch(`${API_BASE}/api/proxy`, {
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
