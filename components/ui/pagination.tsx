import Link from 'next/link';
import type { Route } from 'next';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({
  page,
  limit,
  total,
  basePath,
  query,
}: {
  page: number;
  limit: number;
  total: number;
  basePath: string;
  query: Record<string, string | undefined>;
}) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  if (totalPages <= 1) return null;

  function buildHref(targetPage: number): Route {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v) params.set(k, v);
    }
    params.set('page', String(targetPage));
    return `${basePath}?${params.toString()}` as Route;
  }

  return (
    <nav
      aria-label="Pagination"
      className="mt-8 flex items-center justify-between border-t border-line pt-5 text-sm"
    >
      <p className="text-xs text-muted">
        Page <span className="font-semibold text-foreground">{page}</span> of{' '}
        <span className="font-semibold text-foreground">{totalPages}</span> ({total}{' '}
        results)
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link
            href={buildHref(page - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-panel px-3 py-1.5 text-xs font-medium text-foreground hover:border-mint/50"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-lg border border-line/50 px-3 py-1.5 text-xs text-slate-600">
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </span>
        )}

        {page < totalPages ? (
          <Link
            href={buildHref(page + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-panel px-3 py-1.5 text-xs font-medium text-foreground hover:border-mint/50"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-lg border border-line/50 px-3 py-1.5 text-xs text-slate-600">
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </nav>
  );
}
