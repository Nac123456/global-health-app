import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const sys = body.sysBp ? Number(body.sysBp) : null;
    const dia = body.diaBp ? Number(body.diaBp) : null;
    const sugar = body.bloodSugar ? Number(body.bloodSugar) : null;
    let riskFlag = 'NORMAL';
    const notes: string[] = [];
    if ((sys && sys >= 160) || (dia && dia >= 100)) { riskFlag = 'HIGH_BP_ALERT'; notes.push(`⚠️ ความดัน (${sys}/${dia}) สูงมากค่ะ กรุณานั่งพัก 15 นาที หากปวดหัวตาพร่าหรือแน่นหน้าอกให้กด SOS ทันทีนะคะ`); }
    else if ((sys && sys >= 140) || (dia && dia >= 90)) { riskFlag = 'ELEVATED_BP_ALERT'; notes.push(`⚠️ ความดัน (${sys}/${dia}) เริ่มสูงเล็กน้อยค่ะ ลดเค็มและพักผ่อนนะคะ`); }
    else if (sys || dia) { notes.push(`✅ ความดัน (${sys}/${dia}) ปกติดีค่ะ`); }
    if (sugar && sugar < 70) { riskFlag = 'LOW_SUGAR_ALERT'; notes.push(`🚨 น้ำตาล (${sugar} mg/dL) ต่ำกว่าปกติค่ะ! รีบดื่มน้ำหวานหรืออมลูกอมทันทีนะคะ`); }
    else if (sugar && sugar >= 180) { riskFlag = 'HIGH_SUGAR_ALERT'; notes.push(`⚠️ น้ำตาล (${sugar} mg/dL) สูงกว่าเกณฑ์ค่ะ ดื่มน้ำเปล่าตามมากๆ นะคะ`); }
    else if (sugar) { notes.push(`✅ ค่าน้ำตาล (${sugar} mg/dL) ปกติดีค่ะ`); }
    try { await supabaseAdmin.from('glife_module_vitals_meds').insert({ user_id: body.userId || null, sys_bp: sys, dia_bp: dia, blood_sugar: sugar, encrypted_med_note: body.medNote ? encryptForVault(String(body.medNote)) : null, risk_flag: riskFlag }); } catch {}
    return NextResponse.json({ ok: true, riskFlag, advice: notes.join(' ') || '✅ บันทึกค่าสุขภาพเรียบร้อยแล้วค่ะ' });
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}