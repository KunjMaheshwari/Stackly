import React from 'react';
import { cn } from '@/lib/utils';

interface DevSpaceLogoProps {
  className?: string;
}

/**
 * Original geometric DevSpace brand mark:
 * Minimalist dual-facet prism representing structured code & execution workspaces.
 */
export const DevSpaceLogo: React.FC<DevSpaceLogoProps> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={cn('h-5 w-5 shrink-0', className)}
    aria-hidden="true"
  >
    <rect
      x="2"
      y="2"
      width="20"
      height="20"
      rx="5"
      className="fill-bg-panel stroke-border-default"
      strokeWidth="1.25"
    />
    <path
      d="M8.2 8.2L5.2 12L8.2 15.8"
      className="stroke-accent-primary"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M15.8 8.2L18.8 12L15.8 15.8"
      className="stroke-text-primary"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M13.2 7.5L10.8 16.5"
      className="stroke-text-secondary"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);
