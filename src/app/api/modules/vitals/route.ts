import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const userId = body.userId || null;
    const staffCode = String(body.staffCode || 'STAFF-001');
    const sysBp = body.sysBp ? Number(body.sysBp) : null;
    const diaBp = body.diaBp ? Number(body.diaBp) : null;
    const bloodSugar = body.bloodSugar ? Number(body.bloodSugar) : null;
    const medNote = String(body.medNote || '').trim();

    const { data: staffRow } = await supabaseAdmin
      .from('glife_staff_directory')
      .select('id')
      .eq('staff_code', staffCode)
      .maybeSingle();

    let riskFlag = 'NORMAL';
    let alertAdvice = 'บันทึกค่าสุขภาพเรียบร้อยแล้วค่ะ ค่าอยู่ในเกณฑ์ปกติ ดูแลสุขภาพดีมากเลยนะคะ';

    if ((sysBp && sysBp >= 160) || (diaBp && diaBp >= 100)) {
      riskFlag = 'HIGH_BP_ALERT';
      alertAdvice = '⚠️ แจ้งเตือนความดันโลหิตสูง! กรุณานั่งพักผ่อน 15 นาที คลายเสื้อผ้าให้หลวม หากมีอาการปวดหัวรุนแรงหรือแน่นหน้าอกให้กดปุ่ม SOS ทันทีค่ะ';
    } else if (bloodSugar && bloodSugar < 70) {
      riskFlag = 'LOW_SUGAR_ALERT';
      alertAdvice = '⚠️ แจ้งเตือนน้ำตาลในเลือดต่ำ! หากรู้สึกใจสั่นหรือเวียนหัว ให้รีบดื่มน้ำหวานหรืออมลูกอมทันทีนะคะ';
    }

    const { error } = await supabaseAdmin.from('glife_module_vitals_meds').insert({
      user_id: userId,
      staff_id: staffRow?.id || null,
      sys_bp: sysBp,
      dia_bp: diaBp,
      blood_sugar: bloodSugar,
      encrypted_med_note: medNote ? encryptForVault(medNote) : null,
      risk_flag: riskFlag,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, riskFlag, advice: alertAdvice });
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
