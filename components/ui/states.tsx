import * as React from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-dashed border-line bg-panel/60 px-6 py-12 text-center',
        className
      )}
    >
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-line bg-elevated text-mint">
        <Icon size={22} />
      </div>
      <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
        {description}
      </p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  action,
  className,
}: {
  title?: string;
  message: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-2xl border border-rose-500/30 bg-rose-950/20 px-6 py-6 text-left',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-rose-200">{title}</h3>
          <p className="text-sm text-rose-200/80">{message}</p>
          {action && <div className="pt-2">{action}</div>}
        </div>
      </div>
    </div>
  );
}
