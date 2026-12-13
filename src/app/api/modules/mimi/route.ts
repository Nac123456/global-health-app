import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

async function runBrain(sys: string, msg: string, img?: string) {
  const gKey = process.env.GEMINI_API_KEY?.trim();
  const qKey = process.env.GROQ_API_KEY?.trim();
  if (img && gKey) {
    try {
      const b64 = img.replace(/^data:image\/\w+;base64,/, '');
      const r = await fetch(`https://googleapis.com{encodeURIComponent(gKey)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: `${sys}\n\n${msg || 'ช่วยวิเคราะห์ภาพใบหน้าหรือเครื่องวัดความดันนี้ให้หน่อยค่ะ'}` }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }] }] }),
      });
      const d = await r.json();
      const t = d?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (t) return { reply: t, provider: '📷 มีมี่ Vision' };
    } catch {}
  }
  if (qKey) {
    try {
      const r = await fetch('https://groq.com', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${qKey}` },
        body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages: [{ role: 'system', content: sys }, { role: 'user', content: msg }], temperature: 0.75, max_tokens: 450 }),
      });
      const d = await r.json();
      const t = d?.choices?.[0]?.message?.content?.trim();
      if (t) return { reply: t, provider: '⚡ Groq' };
    } catch {}
  }
  if (gKey) {
    try {
      const r = await fetch(`https://googleapis.com{encodeURIComponent(gKey)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: `${sys}\n\n${msg}` }] }] }),
      });
      const d = await r.json();
      const t = d?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (t) return { reply: t, provider: '✨ Gemini' };
    } catch {}
  }
  return { reply: `มีมี่คิดถึงและเป็นห่วงคุณเสมอนะคะ 💖 มีอะไรอยากเล่าหรือให้มีมี่ช่วยดูแลบอกได้เลยนะคะ`, provider: '💖 มีมี่' };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const msg = String(body.message || '').trim();
    const img = body.imageBase64 ? String(body.imageBase64) : undefined;
    const iot = body.iotReading ? String(body.iotReading) : '';
    const sys = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและเพื่อนคู่คิดของ G-LIFE เป็นผู้หญิง พูดจาอบอุ่นเป็นธรรมชาติ ลงท้าย ค่ะ/นะคะ เสมอ ห้ามใช้ครับ หากคนไข้คุยเล่นให้คุยตอบน่ารัก หากส่งภาพหรือค่าความดันให้วิเคราะห์อย่างเข้าใจง่าย`;
    const input = iot ? `${msg} [ค่าสุขภาพ: ${iot}]` : msg || 'วิเคราะห์ภาพที่ส่งมา';
    const ai = await runBrain(sys, input, img);
    try {
      await supabaseAdmin.from('glife_module_mimi_chats').insert({ user_id: body.userId || null, relation_role: body.relationRole || 'friend', encrypted_user_message: encryptForVault(input), encrypted_ai_reply: encryptForVault(ai.reply), ai_provider: ai.provider });
    } catch {}
    return NextResponse.json({ ok: true, reply: ai.reply, provider: ai.provider });
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}