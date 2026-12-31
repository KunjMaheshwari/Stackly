import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useUIStore } from '@/store/useUIStore';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useUIStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-1.5 pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="animate-stackly-toast pointer-events-auto flex items-center gap-2 rounded-md border border-border-default bg-bg-elevated px-3 py-2 text-xs text-text-primary shadow-lg"
        >
          {toast.type === 'success' && (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-status-success" />
          )}
          {toast.type === 'error' && (
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-status-error" />
          )}
          {toast.type === 'info' && (
            <Info className="h-3.5 w-3.5 shrink-0 text-accent-primary" />
          )}
          <span>{toast.message}</span>
          <button
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="ml-1 rounded p-0.5 text-text-muted hover:text-text-primary"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  );
};
