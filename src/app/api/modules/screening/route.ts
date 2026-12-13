import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const symptoms = String(body.symptoms || '').trim();
    const isRed = /(เจ็บหน้าอก|หายใจไม่ออก|หมดสติ|ชัก|ปากเบี้ยว|แขนขาอ่อนแรง)/.test(symptoms);
    const severity = isRed ? 'RED' : 'GREEN';
    let assessment = '';
    const qKey = process.env.GROQ_API_KEY?.trim();
    if (qKey) {
      try {
        const r = await fetch('https://groq.com', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${qKey}` },
          body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages: [{ role: 'system', content: 'คุณคือพยาบาล AI ชื่อมีมี่ วิเคราะห์อาการเบื้องต้นอย่างอ่อนโยน แนะนำวิธีดูแลตัวเอง ลงท้าย ค่ะ/นะคะ เสมอ' }, { role: 'user', content: `อาการ: ${symptoms}` }], max_tokens: 400 }),
        });
        const d = await r.json();
        assessment = d?.choices?.[0]?.message?.content?.trim() || '';
      } catch {}
    }
    if (!assessment) {
      assessment = isRed ? `⚠️ อาการ "${symptoms}" เป็นสัญญาณอันตรายเร่งด่วนค่ะ กรุณากดปุ่ม SOS สีแดงทันทีนะคะ` : `มีมี่ประเมินอาการ "${symptoms}" เบื้องต้นแล้วนะคะ แนะนำดื่มน้ำอุ่นมากๆ พักผ่อนให้เพียงพอ หากมีไข้สูงหรืออาการไม่ดีขึ้นใน 2-3 วันควรพบแพทย์นะคะ 💖`;
    }
    try { await supabaseAdmin.from('glife_module_screenings').insert({ user_id: body.userId || null, severity_level: severity, encrypted_symptoms: encryptForVault(symptoms), encrypted_ai_assessment: encryptForVault(assessment) }); } catch {}
    return NextResponse.json({ ok: true, severity, assessment, provider: '🩺 มีมี่คัดกรอง' });
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}