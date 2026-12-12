import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { decryptAtRest } from '@/lib/glife-vault';

export async function GET() {
  try {
    const [{ data: logs }, { data: records }] = await Promise.all([
      supabaseAdmin.from('glife_audit_trail').select('*').order('created_at', { ascending: false }).limit(30),
      supabaseAdmin.from('glife_health_records').select('*').order('created_at', { ascending: false }).limit(20),
    ]);

    const decryptedRecords = (records || []).map((row) => ({
      ...row,
      symptom_input: decryptAtRest(row.symptom_input),
      ai_summary: decryptAtRest(row.ai_summary),
    }));

    return NextResponse.json({
      ok: true,
      logs: logs || [],
      records: decryptedRecords,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Load logs failed' }, { status: 500 });
  }
}
