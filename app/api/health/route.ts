import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export async function GET() {
  const timestamp = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        status: 'degraded',
        service: 'pumptek',
        database: 'unconfigured',
        timestamp,
      },
      { status: 503 }
    );
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from('project_categories')
      .select('id', { count: 'exact', head: true });

    if (error) {
      return NextResponse.json(
        {
          status: 'degraded',
          service: 'pumptek',
          database: 'unreachable',
          timestamp,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      status: 'ok',
      service: 'pumptek',
      database: 'connected',
      timestamp,
    });
  } catch {
    return NextResponse.json(
      {
        status: 'degraded',
        service: 'pumptek',
        database: 'unreachable',
        timestamp,
      },
      { status: 503 }
    );
  }
}
