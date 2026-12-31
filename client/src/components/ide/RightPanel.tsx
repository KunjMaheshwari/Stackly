import React, { useMemo } from 'react';
import {
  FileText,
  Timer,
  BookOpen,
  Info,
  Hammer,
  Package,
  Bug,
} from 'lucide-react';
import { ExecutionAction } from '@devspace/shared';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useExecutionStore } from '@/store/useExecutionStore';
import { useUIStore, RightPanelTab } from '@/store/useUIStore';
import { NotesPanel } from '@/components/dsa/NotesPanel';
import { InterviewTimer } from '@/components/dsa/InterviewTimer';
import { DSATemplatesPanel } from '@/components/dsa/DSATemplatesPanel';
import { DebugPanel } from '@/components/debug/DebugPanel';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

function extractMavenDependencies(pomXml: string): Array<{ artifactId: string; version: string }> {
  const deps: Array<{ artifactId: string; version: string }> = [];
  const depBlocks = pomXml.match(/<dependency>[\s\S]*?<\/dependency>/g) ?? [];
  for (const block of depBlocks) {
    const art = /<artifactId>([^<]+)<\/artifactId>/.exec(block)?.[1]?.trim();
    const ver = /<version>([^<]+)<\/version>/.exec(block)?.[1]?.trim() || 'managed';
    if (art) deps.push({ artifactId: art, version: ver });
  }
  return deps;
}

function extractGradleDependencies(gradleText: string): string[] {
  const matches = gradleText.match(/['"][a-zA-Z0-9._-]+:[a-zA-Z0-9._-]+:[^'"]+['"]/g) ?? [];
  return matches.map((m) => m.slice(1, -1));
}

export const RightPanel: React.FC = () => {
  const { getActiveProject, saveNow } = useWorkspaceStore();
  const { isRunning, runAction } = useExecutionStore();
  const { rightPanelTab, setRightPanelTab, setBottomPanelTab } = useUIStore();

  const project = getActiveProject();

  const parsedDeps = useMemo(() => {
    if (!project) return [];
    const pom = project.files.find((f) => f.path === 'pom.xml');
    if (pom) {
      return extractMavenDependencies(pom.content).map((d) => `${d.artifactId} (${d.version})`);
    }
    const gradle = project.files.find(
      (f) => f.path === 'build.gradle' || f.path === 'build.gradle.kts'
    );
    if (gradle) {
      return extractGradleDependencies(gradle.content);
    }
    return [];
  }, [project?.files]);

  if (!project) return null;

  const tabs: Array<{ id: RightPanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'debug', label: 'Debug', icon: <Bug className="h-3.5 w-3.5" /> },
    { id: 'notes', label: 'Notes', icon: <FileText className="h-3.5 w-3.5" /> },
    { id: 'timer', label: 'Timer', icon: <Timer className="h-3.5 w-3.5" /> },
    ...(project.workspace === 'dsa'
      ? [{ id: 'templates' as RightPanelTab, label: 'Templates', icon: <BookOpen className="h-3.5 w-3.5" /> }]
      : []),
    { id: 'info', label: 'Project', icon: <Info className="h-3.5 w-3.5" /> },
  ];

  const triggerBuild = async (action: ExecutionAction) => {
    await saveNow();
    setBottomPanelTab('terminal');
    runAction(action, project);
  };

  return (
    <div className="flex h-full flex-col border-l border-border-subtle bg-bg-secondary">
      <div className="flex h-9 shrink-0 items-center gap-0.5 border-b border-border-subtle px-1.5 select-none overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setRightPanelTab(tab.id)}
            className={cn(
              'flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors shrink-0',
              rightPanelTab === tab.id
                ? 'bg-bg-active text-text-primary'
                : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {rightPanelTab === 'debug' && <DebugPanel />}
        {rightPanelTab === 'notes' && <NotesPanel />}
        {rightPanelTab === 'timer' && <InterviewTimer />}
        {rightPanelTab === 'templates' && <DSATemplatesPanel />}
        {rightPanelTab === 'info' && (
          <div className="p-3 space-y-4 text-xs">
            <div className="rounded-lg border border-border-subtle bg-bg-primary p-3 space-y-1.5">
              <div className="font-semibold text-text-primary">{project.name}</div>
              <div className="flex items-center gap-1.5">
                <Badge variant="accent">{project.workspace}</Badge>
                <Badge>{project.buildTool.toUpperCase()}</Badge>
                <Badge>Java 21</Badge>
              </div>
              <p className="text-[11px] text-text-muted pt-1">
                {project.files.length} files stored locally in IndexedDB
              </p>
            </div>

            {project.buildTool === 'maven' && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  <Hammer className="h-3.5 w-3.5" />
                  Maven Commands
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    size="xs"
                    disabled={isRunning}
                    onClick={() => void triggerBuild('mvn-clean')}
                  >
                    mvn clean
                  </Button>
                  <Button
                    size="xs"
                    disabled={isRunning}
                    onClick={() => void triggerBuild('mvn-compile')}
                  >
                    mvn compile
                  </Button>
                  <Button
                    size="xs"
                    disabled={isRunning}
                    onClick={() => void triggerBuild('mvn-test')}
                  >
                    mvn test
                  </Button>
                  <Button
                    size="xs"
                    disabled={isRunning}
                    onClick={() => void triggerBuild('mvn-clean-test')}
                  >
                    mvn clean test
                  </Button>
                </div>
              </div>
            )}

            {project.buildTool === 'gradle' && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  <Hammer className="h-3.5 w-3.5" />
                  Gradle Commands
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    size="xs"
                    disabled={isRunning}
                    onClick={() => void triggerBuild('gradle-build')}
                  >
                    gradle build
                  </Button>
                  <Button
                    size="xs"
                    disabled={isRunning}
                    onClick={() => void triggerBuild('gradle-test')}
                  >
                    gradle test
                  </Button>
                </div>
              </div>
            )}

            {parsedDeps.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  <Package className="h-3.5 w-3.5" />
                  Detected Dependencies
                </div>
                <ul className="space-y-1">
                  {parsedDeps.map((dep, idx) => (
                    <li
                      key={idx}
                      className="rounded border border-border-subtle bg-bg-primary px-2.5 py-1.5 font-mono text-[11px] text-text-secondary break-all"
                    >
                      {dep}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
