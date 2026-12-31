import React from 'react';
import { Braces, Regex, Send, FileText } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { useUIStore, DevToolType } from '@/store/useUIStore';
import { JsonFormatter } from './JsonFormatter';
import { RegexTester } from './RegexTester';
import { ApiTester } from './ApiTester';
import { MarkdownPreview } from './MarkdownPreview';
import { cn } from '@/lib/utils';

const TOOL_TABS: Array<{ id: Exclude<DevToolType, null>; label: string; icon: React.ReactNode }> = [
  { id: 'json', label: 'JSON Formatter', icon: <Braces className="h-3.5 w-3.5" /> },
  { id: 'regex', label: 'Regex Tester', icon: <Regex className="h-3.5 w-3.5" /> },
  { id: 'api', label: 'API Tester', icon: <Send className="h-3.5 w-3.5" /> },
  { id: 'markdown', label: 'Markdown Preview', icon: <FileText className="h-3.5 w-3.5" /> },
];

export const DevToolsModal: React.FC = () => {
  const { activeDevTool, setActiveDevTool } = useUIStore();

  return (
    <Dialog
      open={activeDevTool !== null}
      onClose={() => setActiveDevTool(null)}
      title="Developer Utilities"
      description="Built-in engineering tools for JSON, Regex, HTTP requests, and Markdown."
      className="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5 border-b border-border-subtle pb-3">
          {TOOL_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveDevTool(tab.id)}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                activeDevTool === tab.id
                  ? 'bg-accent-primary text-white'
                  : 'bg-bg-secondary text-text-secondary hover:bg-bg-hover hover:text-text-primary'
              )}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        <div className="min-h-[380px]">
          {activeDevTool === 'json' && <JsonFormatter />}
          {activeDevTool === 'regex' && <RegexTester />}
          {activeDevTool === 'api' && <ApiTester />}
          {activeDevTool === 'markdown' && <MarkdownPreview />}
        </div>
      </div>
    </Dialog>
  );
};
