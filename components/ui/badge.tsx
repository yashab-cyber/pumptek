import * as React from 'react';
import { cn } from '@/lib/utils';

export type BadgeTone =
  | 'default'
  | 'mint'
  | 'indigo'
  | 'amber'
  | 'rose'
  | 'emerald';

const toneClasses: Record<BadgeTone, string> = {
  default: 'border-line bg-elevated text-slate-300',
  mint: 'border-mint/25 bg-mint/10 text-mint',
  indigo: 'border-indigoAccent/30 bg-indigoAccent/10 text-indigo-300',
  amber: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
  rose: 'border-rose-400/25 bg-rose-400/10 text-rose-300',
  emerald: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300',
};

export function Badge({
  children,
  tone = 'default',
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
        toneClasses[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
