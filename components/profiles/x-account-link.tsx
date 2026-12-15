import { ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';

export const PUMPTEK_X_HANDLE = '_pumptek';
export const PUMPTEK_X_URL = 'https://x.com/_pumptek';

export function XLogoIcon({
  size = 14,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function XAccountLink({
  xUrl,
  xUsername,
  compact = false,
  className,
}: {
  xUrl: string | null | undefined;
  xUsername?: string | null;
  compact?: boolean;
  className?: string;
}) {
  if (!xUrl) return null;
  const label = xUsername ? `@${xUsername}` : 'X Account';

  return (
    <a
      href={xUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex items-center gap-1.5 text-slate-300 transition hover:text-mint',
        compact &&
          'rounded-md border border-line/70 bg-elevated px-2 py-0.5 text-[11px]',
        className
      )}
    >
      <XLogoIcon size={compact ? 11 : 13} />
      <span>{label}</span>
      {!compact && <ExternalLink size={11} />}
    </a>
  );
}
