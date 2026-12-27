import React from 'react';
import { cn } from '@/lib/utils';

export function NoteNestLogo({
  className,
  showText = true,
  size = 32,
}: {
  className?: string;
  showText?: boolean;
  size?: number;
}) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="11" fill="#6C47FF" />
        <path
          d="M12 13.5C12 12.12 13.12 11 14.5 11H21.5C24.54 11 27 13.46 27 16.5V27.5C27 28.33 26.33 29 25.5 29H14.5C13.12 29 12 27.88 12 26.5V13.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M16 17H22.5M16 21H22.5M16 25H20"
          stroke="#6C47FF"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="27.5" cy="12.5" r="4.5" fill="#FBBF24" stroke="#6C47FF" strokeWidth="1.5" />
      </svg>
      {showText && (
        <span className="font-bold tracking-tight text-[18px] text-[var(--text-primary)]">
          Note<span className="text-[var(--accent)]">Nest</span>
        </span>
      )}
    </div>
  );
}
