import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  try {
    const start = Date.now();
    const { count, error } = await supabaseAdmin
      .from('glife_users')
      .select('id', { count: 'exact', head: true });

    if (error) {
      return NextResponse.json({ ok: false, status: 'DB_ERROR', error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      status: 'ALIVE_AND_ACTIVE',
      latencyMs: Date.now() - start,
      totalUsers: count ?? 0,
      checkedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
