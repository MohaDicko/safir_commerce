import * as React from 'react';
import { cn } from '@/lib/utils';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)]',
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
