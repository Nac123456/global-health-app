import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { generateGlifeAiReply } from '@/lib/glife-ai-router';
import { encryptForVault } from '@/lib/glife-vault';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const symptoms = String(body.symptoms || '').trim();
    const userId = body.userId || null;
    const staffCode = String(body.staffCode || 'STAFF-001');

    const { data: staffRow } = await supabaseAdmin
      .from('glife_staff_directory')
      .select('id')
      .eq('staff_code', staffCode)
      .maybeSingle();

    const isRed = /(เจ็บหน้าอก|หายใจไม่ออก|หมดสติ|ชัก|ปากเบี้ยว|แขนขาอ่อนแรง|เลือดออกมาก)/.test(symptoms);
    const severity = isRed ? 'RED' : 'GREEN';

    const prompt = `คุณคือพยาบาล AI คัดกรองอาการของ G-LIFE วิเคราะห์อาการเบื้องต้นอย่างปลอดภัยและแนะนำวิธีดูแลตัว: "${symptoms}"`;
    const aiRes = await generateGlifeAiReply({ prompt, rawMessage: symptoms, preferredProvider: 'auto', enableAutoLearn: true });

    await supabaseAdmin.from('glife_module_screenings').insert({
      user_id: userId,
      staff_id: staffRow?.id || null,
      severity_level: severity,
      encrypted_symptoms: encryptForVault(symptoms),
      encrypted_ai_assessment: encryptForVault(aiRes.reply),
      gps_6_snapshot: Array.isArray(body.geoSources) ? body.geoSources : [],
    });

    return NextResponse.json({ ok: true, severity, assessment: aiRes.reply, provider: aiRes.provider });
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
