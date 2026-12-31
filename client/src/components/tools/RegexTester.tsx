import React, { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/Badge';

interface MatchResult {
  index: number;
  fullMatch: string;
  groups: string[];
}

export const RegexTester: React.FC = () => {
  const [pattern, setPattern] = useState('([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})');
  const [flags, setFlags] = useState('g');
  const [testString, setTestString] = useState(
    'Contact engineering@devspace.dev or qa.team@example.org for automation reports.'
  );

  const { matches, error } = useMemo(() => {
    if (!pattern) return { matches: [] as MatchResult[], error: null };
    try {
      const normalizedFlags = flags.includes('g') ? flags : `${flags}g`;
      const regex = new RegExp(pattern, normalizedFlags);
      const found: MatchResult[] = [];
      let m: RegExpExecArray | null;
      let safety = 0;

      while ((m = regex.exec(testString)) !== null && safety < 200) {
        safety++;
        found.push({
          index: m.index,
          fullMatch: m[0],
          groups: m.slice(1).map((g) => g ?? ''),
        });
        if (m[0].length === 0) regex.lastIndex++;
      }
      return { matches: found, error: null };
    } catch (e) {
      return {
        matches: [] as MatchResult[],
        error: e instanceof Error ? e.message : 'Invalid regular expression',
      };
    }
  }, [pattern, flags, testString]);

  const javaEscaped = pattern.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

  return (
    <div className="flex flex-col h-full space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <div className="sm:col-span-3 space-y-1">
          <label className="text-[11px] font-medium text-text-secondary">Regular Expression</label>
          <input
            type="text"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            className="w-full rounded-md border border-border-default bg-bg-primary px-2.5 py-1.5 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-text-secondary">Flags</label>
          <input
            type="text"
            value={flags}
            onChange={(e) => setFlags(e.target.value)}
            placeholder="gim"
            className="w-full rounded-md border border-border-default bg-bg-primary px-2.5 py-1.5 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-md border border-border-subtle bg-bg-secondary px-3 py-1.5 font-mono text-[11px] text-text-secondary overflow-x-auto">
        <span className="text-text-muted">Java Pattern: </span>
        <span className="text-accent-primary">Pattern.compile("{javaEscaped}")</span>
      </div>

      {error && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="space-y-1">
        <label className="text-[11px] font-medium text-text-secondary">Test String</label>
        <textarea
          rows={4}
          value={testString}
          onChange={(e) => setTestString(e.target.value)}
          className="w-full rounded-md border border-border-default bg-bg-primary p-2.5 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none resize-none"
        />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            Matches
          </span>
          <Badge variant={matches.length > 0 ? 'success' : 'default'}>
            {matches.length} found
          </Badge>
        </div>

        {matches.map((m, idx) => (
          <div
            key={idx}
            className="rounded-md border border-border-subtle bg-bg-secondary p-2.5 text-xs space-y-1"
          >
            <div className="flex items-center justify-between font-mono">
              <span className="text-emerald-400 font-medium">Match #{idx + 1}: "{m.fullMatch}"</span>
              <span className="text-[10px] text-text-muted">index {m.index}</span>
            </div>
            {m.groups.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {m.groups.map((g, gi) => (
                  <Badge key={gi} variant="accent">
                    Group {gi + 1}: {g}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
