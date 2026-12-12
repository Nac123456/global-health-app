import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const note = String(body.note || 'แจ้งเหตุฉุกเฉิน SOS').trim();
    const userId = body.userId || null;
    const staffCode = String(body.staffCode || 'STAFF-001');

    const { data: staffRow } = await supabaseAdmin
      .from('glife_staff_directory')
      .select('id')
      .eq('staff_code', staffCode)
      .maybeSingle();

    await supabaseAdmin.from('glife_module_sos_alerts').insert({
      user_id: userId,
      staff_id: staffRow?.id || null,
      sos_status: 'ACTIVE',
      encrypted_emergency_note: encryptForVault(note),
      primary_lat: body.lat ?? null,
      primary_lng: body.lng ?? null,
      gps_6_snapshot: Array.isArray(body.geoSources) ? body.geoSources : [],
    });

    return NextResponse.json({ ok: true, message: '🚨 บันทึกสัญญาณ SOS เข้ารหัสและส่งถึงศูนย์กู้ชีพแล้วค่ะ' });
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
