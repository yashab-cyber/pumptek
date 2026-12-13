import { NextResponse } from 'next/server';

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
};

export function apiSuccess<T>(
  data: T,
  meta?: PaginationMeta | Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(meta ? { data, meta } : { data }, { status });
}

export function apiError(
  error: string,
  code:
    | 'VALIDATION_ERROR'
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'CONFLICT'
    | 'RATE_LIMITED'
    | 'INVALID_STATE'
    | 'SERVER_CONFIG_REQUIRED'
    | 'INTERNAL_ERROR',
  status: number,
  issues?: unknown,
  headers?: HeadersInit
) {
  return NextResponse.json(
    issues !== undefined ? { error, code, issues } : { error, code },
    { status, headers }
  );
}
