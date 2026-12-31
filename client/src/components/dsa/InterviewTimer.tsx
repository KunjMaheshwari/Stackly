import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Timer } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatTimer } from '@/lib/utils';

export const InterviewTimer: React.FC = () => {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const handleReset = () => {
    setRunning(false);
    setElapsedSeconds(0);
  };

  return (
    <div className="p-3 space-y-4">
      <div className="rounded-lg border border-border-default bg-bg-secondary p-4 text-center">
        <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-text-muted uppercase tracking-wider">
          <Timer className="h-3.5 w-3.5 text-accent-primary" />
          Interview Timer
        </div>
        <div
          data-testid="interview-timer-display"
          className="mt-2 font-mono text-3xl font-semibold tracking-wider text-text-primary"
        >
          {formatTimer(elapsedSeconds)}
        </div>
        <div className="mt-3 flex items-center justify-center gap-2">
          {!running ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setRunning(true)}
              data-testid="timer-start"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {elapsedSeconds === 0 ? 'Start' : 'Resume'}
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRunning(false)}
              data-testid="timer-pause"
            >
              <Pause className="h-3.5 w-3.5" />
              Pause
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReset}
            data-testid="timer-reset"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-border-subtle bg-bg-secondary/60 p-3 text-[11px] text-text-secondary space-y-1.5">
        <div className="font-medium text-text-primary">Interview Pacing Guide</div>
        <div className="flex justify-between">
          <span>Clarify & Edge Cases</span>
          <span className="font-mono text-text-muted">0 – 10m</span>
        </div>
        <div className="flex justify-between">
          <span>Design & Complexity</span>
          <span className="font-mono text-text-muted">10 – 25m</span>
        </div>
        <div className="flex justify-between">
          <span>Implementation</span>
          <span className="font-mono text-text-muted">25 – 45m</span>
        </div>
        <div className="flex justify-between">
          <span>Dry Run & Custom Tests</span>
          <span className="font-mono text-text-muted">45 – 60m+</span>
        </div>
      </div>
    </div>
  );
};
