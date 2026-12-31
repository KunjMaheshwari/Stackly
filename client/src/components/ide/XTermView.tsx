import React, { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { CornerDownLeft } from 'lucide-react';
import { useExecutionStore } from '@/store/useExecutionStore';
import { useUIStore } from '@/store/useUIStore';

function getTerminalTheme(theme: 'dark' | 'light') {
  return theme === 'dark'
    ? {
        background: '#0d1117',
        foreground: '#e6eaf0',
        cursor: '#a78bfa',
        selectionBackground: 'rgba(167, 139, 250, 0.25)',
        black: '#141820',
        red: '#f87171',
        green: '#4ade80',
        yellow: '#fbbf24',
        blue: '#60a5fa',
        magenta: '#a78bfa',
        cyan: '#67e8f9',
        white: '#e6eaf0',
      }
    : {
        background: '#ffffff',
        foreground: '#111318',
        cursor: '#7c5cfc',
        selectionBackground: 'rgba(124, 92, 252, 0.2)',
      };
}

export const XTermView: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const lineBufferRef = useRef('');

  const { registerTerminalWriter, sendStdin, stopExecution, isRunning } =
    useExecutionStore();
  const { settings } = useUIStore();
  const [stdinInput, setStdinInput] = useState('');

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: settings.terminalCursorStyle,
      fontSize: settings.terminalFontSize,
      fontFamily: settings.terminalFontFamily,
      convertEol: true,
      theme: getTerminalTheme(settings.theme),
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);

    try {
      fitAddon.fit();
    } catch {
      // Container might not be laid out yet
    }

    term.writeln('\x1b[35mDevSpace\x1b[0m \x1b[90mJava 21 Terminal — press ⌘↵ to run, type here for stdin.\x1b[0m');

    term.onData((data) => {
      if (data === '\x03') {
        term.write('^C\r\n');
        lineBufferRef.current = '';
        stopExecution();
        return;
      }

      if (data === '\r') {
        const line = lineBufferRef.current;
        lineBufferRef.current = '';
        term.write('\r\n');
        sendStdin(line + '\n');
        return;
      }

      if (data === '\x7f') {
        if (lineBufferRef.current.length > 0) {
          lineBufferRef.current = lineBufferRef.current.slice(0, -1);
          term.write('\b \b');
        }
        return;
      }

      lineBufferRef.current += data;
      term.write(data);
    });

    termRef.current = term;
    fitRef.current = fitAddon;
    registerTerminalWriter((chunk) => term.write(chunk));

    const observer = new ResizeObserver(() => {
      try {
        fitAddon.fit();
      } catch {
        // ignore resize race
      }
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      registerTerminalWriter(null);
      term.dispose();
      termRef.current = null;
      fitRef.current = null;
    };
  }, []);

  // Dynamically apply theme, font, and cursor settings without recreating terminal
  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    term.options.theme = getTerminalTheme(settings.theme);
    term.options.fontSize = settings.terminalFontSize;
    term.options.fontFamily = settings.terminalFontFamily;
    term.options.cursorStyle = settings.terminalCursorStyle;
    try {
      fitRef.current?.fit();
    } catch {
      // ignore
    }
  }, [
    settings.theme,
    settings.terminalFontSize,
    settings.terminalFontFamily,
    settings.terminalCursorStyle,
  ]);

  const handleSendInput = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stdinInput) return;
    const payload = stdinInput.endsWith('\n') ? stdinInput : `${stdinInput}\n`;
    termRef.current?.write(`\x1b[35m> ${stdinInput}\x1b[0m\r\n`);
    sendStdin(payload);
    setStdinInput('');
  };

  return (
    <div className="flex h-full flex-col bg-bg-editor">
      <div
        ref={containerRef}
        data-testid="xterm-container"
        className="flex-1 min-h-0 px-2.5 py-1.5 overflow-hidden"
      />
      <form
        onSubmit={handleSendInput}
        className="flex h-8 shrink-0 items-center gap-2 border-t border-border-subtle bg-bg-panel px-2.5"
      >
        <span className="text-[11px] font-mono text-text-muted shrink-0">stdin</span>
        <input
          type="text"
          value={stdinInput}
          onChange={(e) => setStdinInput(e.target.value)}
          disabled={!isRunning}
          data-testid="stdin-input"
          placeholder={
            isRunning
              ? 'Type input and press Enter...'
              : 'Run program to send interactive stdin'
          }
          className="flex-1 bg-transparent font-mono text-xs text-text-primary placeholder:text-text-muted focus:outline-none disabled:opacity-45"
        />
        <button
          type="submit"
          disabled={!isRunning || !stdinInput}
          data-testid="stdin-send"
          className="inline-flex items-center gap-1 rounded-[4px] bg-accent-primary px-2 py-0.5 text-[11px] font-semibold text-[#0b0d10] hover:bg-accent-hover disabled:opacity-35"
        >
          <CornerDownLeft className="h-3 w-3" />
          Send
        </button>
      </form>
    </div>
  );
};
