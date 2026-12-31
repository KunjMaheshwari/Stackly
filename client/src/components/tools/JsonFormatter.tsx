import React, { useState } from 'react';
import { CheckCircle2, XCircle, Minimize2, Sparkles, Copy } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export const JsonFormatter: React.FC = () => {
  const [input, setInput] = useState('{\n  "service": "DevSpace IDE",\n  "java": 21,\n  "workspaces": ["DSA", "UI Testing", "API Testing"]\n}');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleFormat = () => {
    try {
      const parsed = JSON.parse(input);
      setInput(JSON.stringify(parsed, null, 2));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid JSON');
    }
  };

  const handleMinify = () => {
    try {
      const parsed = JSON.parse(input);
      setInput(JSON.stringify(parsed));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid JSON');
    }
  };

  const handleValidate = () => {
    try {
      JSON.parse(input);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid JSON');
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(input);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col h-full space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Button variant="primary" size="xs" onClick={handleFormat}>
            <Sparkles className="h-3 w-3" />
            Format
          </Button>
          <Button variant="secondary" size="xs" onClick={handleMinify}>
            <Minimize2 className="h-3 w-3" />
            Minify
          </Button>
          <Button variant="secondary" size="xs" onClick={handleValidate}>
            Validate
          </Button>
          <Button variant="ghost" size="xs" onClick={handleCopy}>
            <Copy className="h-3 w-3" />
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>

        {error ? (
          <div className="inline-flex items-center gap-1.5 text-xs text-red-400">
            <XCircle className="h-3.5 w-3.5" />
            <span>Invalid JSON</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Valid JSON</span>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 font-mono text-xs text-red-300">
          {error}
        </div>
      )}

      <textarea
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          try {
            JSON.parse(e.target.value);
            setError(null);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Invalid JSON');
          }
        }}
        spellCheck={false}
        className="flex-1 min-h-[300px] w-full rounded-lg border border-border-default bg-bg-primary p-3 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none resize-none"
      />
    </div>
  );
};
