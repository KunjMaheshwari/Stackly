import React from 'react';
import {
  Files,
  Search,
  Code2,
  Wrench,
  Settings,
  Braces,
  Regex,
  Send,
  FileText,
} from 'lucide-react';
import { useUIStore, LeftSidebarTab, DevToolType } from '@/store/useUIStore';
import { FileExplorer } from './FileExplorer';
import { GlobalSearch } from './GlobalSearch';
import { SnippetsManager } from '@/components/tools/SnippetsManager';
import { cn } from '@/lib/utils';

const RAIL_ITEMS: Array<{ id: LeftSidebarTab; title: string; icon: React.ReactNode }> = [
  { id: 'explorer', title: 'Explorer', icon: <Files className="h-4 w-4" /> },
  { id: 'search', title: 'Search (Cmd/Ctrl+Shift+F)', icon: <Search className="h-4 w-4" /> },
  { id: 'snippets', title: 'Code Snippets', icon: <Code2 className="h-4 w-4" /> },
  { id: 'utilities', title: 'Developer Tools', icon: <Wrench className="h-4 w-4" /> },
];

const UTILITIES_LIST: Array<{
  id: Exclude<DevToolType, null>;
  name: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'json',
    name: 'JSON Formatter',
    desc: 'Format, minify, and validate JSON',
    icon: <Braces className="h-3.5 w-3.5 text-accent-primary" />,
  },
  {
    id: 'regex',
    name: 'Regex Tester',
    desc: 'Matches, groups & Java Pattern syntax',
    icon: <Regex className="h-3.5 w-3.5 text-status-success" />,
  },
  {
    id: 'api',
    name: 'API Tester',
    desc: 'Send HTTP requests via secure proxy',
    icon: <Send className="h-3.5 w-3.5 text-accent-primary" />,
  },
  {
    id: 'markdown',
    name: 'Markdown Preview',
    desc: 'Live GFM preview for README & notes',
    icon: <FileText className="h-3.5 w-3.5 text-status-warning" />,
  },
];

export const LeftSidebar: React.FC = () => {
  const {
    leftSidebarTab,
    setLeftSidebarTab,
    setActiveDevTool,
    setSettingsModalOpen,
  } = useUIStore();

  return (
    <div className="flex h-full border-r border-border-subtle bg-bg-secondary">
      {/* Compact Activity Sidebar */}
      <div className="flex w-10 shrink-0 flex-col items-center justify-between border-r border-border-subtle bg-bg-primary py-2">
        <div className="flex flex-col items-center gap-1 w-full">
          {RAIL_ITEMS.map((item) => {
            const active = leftSidebarTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setLeftSidebarTab(item.id)}
                title={item.title}
                data-testid={`rail-${item.id}`}
                className={cn(
                  'relative flex h-8 w-8 items-center justify-center rounded-[5px] transition-colors duration-100',
                  active
                    ? 'bg-bg-panel text-text-primary'
                    : 'text-text-muted hover:bg-bg-hover hover:text-text-primary'
                )}
              >
                {active && (
                  <span className="absolute -left-1 top-1.5 bottom-1.5 w-[2px] rounded-r bg-accent-primary" />
                )}
                {item.icon}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setSettingsModalOpen(true)}
          title="Workspace Settings"
          aria-label="Open workspace settings"
          className="flex h-8 w-8 items-center justify-center rounded-[5px] text-text-muted hover:bg-bg-hover hover:text-text-primary transition-colors duration-100"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>

      {/* Sidebar Panel Content */}
      <div className="flex-1 min-w-0 h-full overflow-hidden">
        {leftSidebarTab === 'explorer' && <FileExplorer />}
        {leftSidebarTab === 'search' && <GlobalSearch />}
        {leftSidebarTab === 'snippets' && <SnippetsManager />}
        {leftSidebarTab === 'utilities' && (
          <div className="flex h-full flex-col">
            <div className="border-b border-border-subtle px-3 py-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Developer Tools
              </span>
            </div>
            <div className="p-2 space-y-1.5 overflow-y-auto">
              {UTILITIES_LIST.map((tool) => (
                <button
                  key={tool.id}
                  onClick={() => setActiveDevTool(tool.id)}
                  data-testid={`open-tool-${tool.id}`}
                  className="w-full text-left rounded-[5px] border border-border-subtle bg-bg-primary p-2.5 hover:border-border-strong hover:bg-bg-hover transition-colors duration-100"
                >
                  <div className="flex items-center gap-2">
                    {tool.icon}
                    <span className="text-xs font-medium text-text-primary">{tool.name}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-text-secondary">{tool.desc}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
