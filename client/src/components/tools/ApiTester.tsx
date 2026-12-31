import React, { useState } from 'react';
import { Send, Loader2 } from 'lucide-react';
import { sendApiProxyRequest, ApiProxyResponse } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export const ApiTester: React.FC = () => {
  const [method, setMethod] = useState<HttpMethod>('GET');
  const [url, setUrl] = useState('https://jsonplaceholder.typicode.com/users/1');
  const [queryParams, setQueryParams] = useState('');
  const [headersText, setHeadersText] = useState('{\n  "Accept": "application/json"\n}');
  const [bodyText, setBodyText] = useState('{\n  "name": "Ada Lovelace",\n  "email": "ada@example.com"\n}');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<ApiProxyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResponse(null);

    try {
      let headers: Record<string, string> = {};
      if (headersText.trim()) {
        headers = JSON.parse(headersText) as Record<string, string>;
      }

      let fullUrl = url.trim();
      if (queryParams.trim()) {
        const sep = fullUrl.includes('?') ? '&' : '?';
        fullUrl = `${fullUrl}${sep}${queryParams.trim().replace(/^\?/, '')}`;
      }

      const res = await sendApiProxyRequest({
        method,
        url: fullUrl,
        headers,
        body: method === 'GET' || method === 'DELETE' ? undefined : bodyText,
      });
      setResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  let formattedBody = response?.body ?? '';
  if (response?.body) {
    try {
      formattedBody = JSON.stringify(JSON.parse(response.body), null, 2);
    } catch {
      // keep raw text
    }
  }

  return (
    <div className="flex flex-col h-full space-y-3">
      <form onSubmit={handleSend} className="flex items-center gap-2">
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value as HttpMethod)}
          className="rounded-md border border-border-default bg-bg-primary px-2.5 py-1.5 font-mono text-xs font-semibold text-accent-primary focus:border-accent-primary focus:outline-none"
        >
          {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as HttpMethod[]).map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://api.example.com/resource"
          required
          className="flex-1 rounded-md border border-border-default bg-bg-primary px-3 py-1.5 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none"
        />

        <Button type="submit" variant="primary" size="md" disabled={loading}>
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Send
        </Button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-text-secondary">
            Query Params (e.g. page=1&limit=10)
          </label>
          <input
            type="text"
            value={queryParams}
            onChange={(e) => setQueryParams(e.target.value)}
            className="w-full rounded-md border border-border-default bg-bg-primary px-2.5 py-1.5 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none"
          />
          <label className="block pt-1 text-[11px] font-medium text-text-secondary">
            Headers (JSON)
          </label>
          <textarea
            rows={4}
            value={headersText}
            onChange={(e) => setHeadersText(e.target.value)}
            className="w-full rounded-md border border-border-default bg-bg-primary p-2 font-mono text-[11px] text-text-primary focus:border-accent-primary focus:outline-none resize-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-medium text-text-secondary">
            Request Body (POST / PUT / PATCH)
          </label>
          <textarea
            rows={7}
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            disabled={method === 'GET' || method === 'DELETE'}
            className="w-full rounded-md border border-border-default bg-bg-primary p-2 font-mono text-[11px] text-text-primary focus:border-accent-primary focus:outline-none resize-none disabled:opacity-45"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {response && (
        <div className="flex-1 min-h-0 flex flex-col space-y-2 border-t border-border-subtle pt-2.5">
          <div className="flex items-center gap-2 text-xs">
            <Badge variant={response.status < 300 ? 'success' : response.status < 500 ? 'warning' : 'danger'}>
              {response.status} {response.statusText}
            </Badge>
            <Badge>{response.durationMs} ms</Badge>
            <span className="text-[11px] text-text-muted">
              {Object.keys(response.headers).length} headers
            </span>
          </div>
          <pre className="flex-1 max-h-56 overflow-auto rounded-md border border-border-subtle bg-bg-primary p-3 font-mono text-[11px] text-text-primary whitespace-pre-wrap">
            {formattedBody}
          </pre>
        </div>
      )}
    </div>
  );
};
