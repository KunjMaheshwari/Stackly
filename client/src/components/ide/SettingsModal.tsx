import React, { useState } from 'react';
import { Palette, Code2, Terminal, SlidersHorizontal, RotateCcw } from 'lucide-react';
import { WorkspaceType } from '@devspace/shared';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { StacklyLogo } from '@/components/brand/StacklyLogo';
import { STACKLY_BRAND } from '@/config/brand';
import { useUIStore } from '@/store/useUIStore';
import { cn } from '@/lib/utils';

type SettingsSection = 'appearance' | 'editor' | 'terminal' | 'workspace';

const SECTIONS: Array<{ id: SettingsSection; label: string; icon: React.ReactNode }> = [
  { id: 'appearance', label: 'Appearance', icon: <Palette className="h-3.5 w-3.5" /> },
  { id: 'editor', label: 'Editor', icon: <Code2 className="h-3.5 w-3.5" /> },
  { id: 'terminal', label: 'Terminal', icon: <Terminal className="h-3.5 w-3.5" /> },
  { id: 'workspace', label: 'Workspace', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
];

const ACCENTS: Array<{ id: 'violet' | 'blue' | 'emerald' | 'amber'; label: string; hex: string }> = [
  { id: 'violet', label: 'Stackly Purple', hex: '#8B5CF6' },
  { id: 'blue', label: 'Cobalt', hex: '#60A5FA' },
  { id: 'emerald', label: 'Emerald', hex: '#34D399' },
  { id: 'amber', label: 'Amber', hex: '#FBBF24' },
];

export const SettingsModal: React.FC = () => {
  const {
    settings,
    settingsModalOpen,
    setSettingsModalOpen,
    updateSettings,
    resetSettings,
  } = useUIStore();

  const [section, setSection] = useState<SettingsSection>('appearance');

  return (
    <Dialog
      open={settingsModalOpen}
      onClose={() => setSettingsModalOpen(false)}
      title="Stackly Settings"
      description={`${STACKLY_BRAND.tagline} · Preferences are saved locally.`}
      className="max-w-2xl"
    >
      <div className="flex flex-col sm:flex-row gap-4 min-h-[320px]">
        {/* Category Navigation */}
        <nav className="flex sm:flex-col gap-1 sm:w-40 shrink-0 border-b sm:border-b-0 sm:border-r border-border-subtle pb-2 sm:pb-0 sm:pr-3">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              className={cn(
                'flex items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-xs font-medium transition-colors duration-100',
                section === s.id
                  ? 'bg-accent-subtle text-text-primary'
                  : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
              )}
            >
              {s.icon}
              <span>{s.label}</span>
            </button>
          ))}

          <div className="hidden sm:block mt-auto pt-3 border-t border-border-subtle space-y-2.5">
            <StacklyLogo variant="lockup" size="xs" />
            <Button variant="ghost" size="xs" onClick={resetSettings} className="w-full justify-start">
              <RotateCcw className="h-3 w-3" />
              Reset Defaults
            </Button>
          </div>
        </nav>

        {/* Settings Form */}
        <div className="flex-1 space-y-4 text-xs">
          {section === 'appearance' && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-text-primary">Theme</div>
                  <div className="text-[11px] text-text-muted">Interface color scheme</div>
                </div>
                <div className="flex gap-1">
                  {(['dark', 'light'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => updateSettings({ theme: t })}
                      className={cn(
                        'rounded-[5px] border px-2.5 py-1 text-xs capitalize transition-colors',
                        settings.theme === t
                          ? 'border-accent-primary bg-accent-subtle text-text-primary font-medium'
                          : 'border-border-default bg-bg-secondary text-text-secondary hover:text-text-primary'
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-text-primary">Accent Color</div>
                  <div className="text-[11px] text-text-muted">Primary action & active indicator tint</div>
                </div>
                <div className="flex items-center gap-1.5">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => updateSettings({ accentColor: a.id })}
                      title={a.label}
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full border transition-transform',
                        settings.accentColor === a.id
                          ? 'border-text-primary scale-110'
                          : 'border-border-default'
                      )}
                      style={{ backgroundColor: a.hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-text-primary">UI Density</div>
                  <div className="text-[11px] text-text-muted">Control spacing & density</div>
                </div>
                <select
                  value={settings.uiDensity}
                  onChange={(e) =>
                    updateSettings({ uiDensity: e.target.value as 'compact' | 'comfortable' })
                  }
                  className="rounded-[5px] border border-border-default bg-bg-primary px-2 py-1 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                >
                  <option value="compact">Compact</option>
                  <option value="comfortable">Comfortable</option>
                </select>
              </div>
            </>
          )}

          {section === 'editor' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-text-secondary">Font Size (px)</span>
                  <input
                    type="number"
                    min={11}
                    max={22}
                    value={settings.fontSize}
                    onChange={(e) => updateSettings({ fontSize: Number(e.target.value) || 13 })}
                    className="w-full rounded-[5px] border border-border-default bg-bg-primary px-2 py-1 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-text-secondary">Line Height (px)</span>
                  <input
                    type="number"
                    min={16}
                    max={34}
                    value={settings.lineHeight}
                    onChange={(e) => updateSettings({ lineHeight: Number(e.target.value) || 20 })}
                    className="w-full rounded-[5px] border border-border-default bg-bg-primary px-2 py-1 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-text-secondary">Font Family</span>
                <select
                  value={settings.fontFamily}
                  onChange={(e) => updateSettings({ fontFamily: e.target.value })}
                  className="w-full rounded-[5px] border border-border-default bg-bg-primary px-2 py-1.5 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                >
                  <option value="'JetBrains Mono', 'Fira Code', Menlo, monospace">JetBrains Mono</option>
                  <option value="'Fira Code', 'JetBrains Mono', Menlo, monospace">Fira Code</option>
                  <option value="'SF Mono', Menlo, Monaco, monospace">SF Mono / Menlo</option>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-text-secondary">Tab Size</span>
                  <select
                    value={settings.tabSize}
                    onChange={(e) => updateSettings({ tabSize: Number(e.target.value) })}
                    className="w-full rounded-[5px] border border-border-default bg-bg-primary px-2 py-1 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                  >
                    <option value={2}>2 spaces</option>
                    <option value={4}>4 spaces</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-text-secondary">Line Numbers</span>
                  <select
                    value={settings.lineNumbers}
                    onChange={(e) =>
                      updateSettings({ lineNumbers: e.target.value as 'on' | 'relative' })
                    }
                    className="w-full rounded-[5px] border border-border-default bg-bg-primary px-2 py-1 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                  >
                    <option value="on">Standard</option>
                    <option value="relative">Relative</option>
                  </select>
                </label>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-text-primary">Word Wrap</span>
                  <input
                    type="checkbox"
                    checked={settings.wordWrap === 'on'}
                    onChange={(e) =>
                      updateSettings({ wordWrap: e.target.checked ? 'on' : 'off' })
                    }
                    className="accent-accent-primary"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-text-primary">Minimap</span>
                  <input
                    type="checkbox"
                    checked={settings.minimap}
                    onChange={(e) => updateSettings({ minimap: e.target.checked })}
                    className="accent-accent-primary"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-text-primary">Vim Keybindings</span>
                  <input
                    type="checkbox"
                    checked={settings.vimMode}
                    onChange={(e) => updateSettings({ vimMode: e.target.checked })}
                    className="accent-accent-primary"
                  />
                </label>
              </div>
            </>
          )}

          {section === 'terminal' && (
            <>
              <label className="block space-y-1">
                <span className="text-[11px] text-text-secondary">Terminal Font Size (px)</span>
                <input
                  type="number"
                  min={10}
                  max={20}
                  step={0.5}
                  value={settings.terminalFontSize}
                  onChange={(e) =>
                    updateSettings({ terminalFontSize: Number(e.target.value) || 12.5 })
                  }
                  className="w-32 rounded-[5px] border border-border-default bg-bg-primary px-2 py-1 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-text-secondary">Terminal Font Family</span>
                <select
                  value={settings.terminalFontFamily}
                  onChange={(e) => updateSettings({ terminalFontFamily: e.target.value })}
                  className="w-full rounded-[5px] border border-border-default bg-bg-primary px-2 py-1.5 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                >
                  <option value="'JetBrains Mono', 'Fira Code', Menlo, monospace">JetBrains Mono</option>
                  <option value="'Fira Code', 'JetBrains Mono', Menlo, monospace">Fira Code</option>
                  <option value="'SF Mono', Menlo, Monaco, monospace">SF Mono / Menlo</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-text-secondary">Cursor Style</span>
                <select
                  value={settings.terminalCursorStyle}
                  onChange={(e) =>
                    updateSettings({
                      terminalCursorStyle: e.target.value as 'block' | 'bar' | 'underline',
                    })
                  }
                  className="w-40 rounded-[5px] border border-border-default bg-bg-primary px-2 py-1 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                >
                  <option value="bar">Bar</option>
                  <option value="block">Block</option>
                  <option value="underline">Underline</option>
                </select>
              </label>
            </>
          )}

          {section === 'workspace' && (
            <>
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <div className="font-medium text-text-primary">Autosave</div>
                  <div className="text-[11px] text-text-muted">Automatically persist edits to IndexedDB</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autosave}
                  onChange={(e) => updateSettings({ autosave: e.target.checked })}
                  className="accent-accent-primary"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-text-secondary">Default Workspace (⌘N)</span>
                <select
                  value={settings.defaultWorkspace}
                  onChange={(e) =>
                    updateSettings({ defaultWorkspace: e.target.value as WorkspaceType })
                  }
                  className="w-48 rounded-[5px] border border-border-default bg-bg-primary px-2 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
                >
                  <option value="dsa">DSA</option>
                  <option value="ui-testing">UI Testing</option>
                  <option value="api-testing">API Testing</option>
                </select>
              </label>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
};
