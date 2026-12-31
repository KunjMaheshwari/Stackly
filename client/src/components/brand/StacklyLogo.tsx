import React from 'react';
import { STACKLY_BRAND } from '@/config/brand';
import { cn } from '@/lib/utils';

export interface StacklyLogoProps {
  /**
   * - `full`: Official horizontal Stackly logo image (dark-safe pill in light theme)
   * - `lockup`: Official stacked geometric mark + crisp adaptive Stackly wordmark
   * - `mark`: Compact square stacked geometric symbol only
   */
  variant?: 'full' | 'lockup' | 'mark';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

const MARK_SIZES = {
  xs: 'h-4 w-4',
  sm: 'h-5 w-5',
  md: 'h-6 w-6',
  lg: 'h-9 w-9',
};

const FULL_HEIGHTS = {
  xs: 'h-5',
  sm: 'h-6',
  md: 'h-8',
  lg: 'h-11',
};

const WORDMARK_SIZES = {
  xs: 'text-xs',
  sm: 'text-[13px]',
  md: 'text-sm',
  lg: 'text-lg',
};

export const StacklyLogo: React.FC<StacklyLogoProps> = ({
  variant = 'lockup',
  size = 'sm',
  showTagline = false,
  className,
}) => {
  if (variant === 'mark') {
    return (
      <img
        src={STACKLY_BRAND.assets.logoMark}
        alt={STACKLY_BRAND.name}
        className={cn(
          MARK_SIZES[size],
          'rounded-[4px] object-contain shrink-0 select-none',
          className
        )}
        draggable={false}
      />
    );
  }

  if (variant === 'full') {
    return (
      <div className={cn('inline-flex flex-col items-start', className)}>
        <div className="inline-flex items-center rounded-md bg-[#0B0D10] dark:bg-transparent px-2 py-1 dark:p-0">
          <img
            src={STACKLY_BRAND.assets.logoFull}
            alt={STACKLY_BRAND.name}
            className={cn(
              FULL_HEIGHTS[size],
              'w-auto object-contain select-none rounded-[4px]'
            )}
            draggable={false}
          />
        </div>
        {showTagline && (
          <span className="mt-1.5 text-xs text-text-secondary">
            {STACKLY_BRAND.tagline}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={cn('inline-flex items-center gap-2 select-none', className)}>
      <img
        src={STACKLY_BRAND.assets.logoMark}
        alt=""
        aria-hidden="true"
        className={cn(MARK_SIZES[size], 'rounded-[4px] object-contain shrink-0')}
        draggable={false}
      />
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            WORDMARK_SIZES[size],
            'font-semibold tracking-tight text-text-primary'
          )}
        >
          Stackl<span className="text-accent-primary">y</span>
        </span>
        {showTagline && (
          <span className="mt-0.5 text-[11px] font-normal text-text-secondary">
            {STACKLY_BRAND.tagline}
          </span>
        )}
      </div>
    </div>
  );
};
