import React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className,
}) => {
  const styles = {
    default: 'bg-bg-panel text-text-secondary border-border-default',
    accent: 'bg-accent-subtle text-accent-primary border-accent-primary/25',
    success: 'bg-status-success/12 text-status-success border-status-success/25',
    warning: 'bg-status-warning/12 text-status-warning border-status-warning/25',
    danger: 'bg-status-error/12 text-status-error border-status-error/25',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[10px] font-medium border leading-none',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
};
