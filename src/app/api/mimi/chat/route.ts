import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type Turn = { sender?: string; text?: string };

async function runBrain(sys: string, msg: string, img?: string, hist: Turn[] = []) {
  const gKey = (process.env.GEMINI_API_KEY || '').trim();
  const qKey = (process.env.GROQ_API_KEY || '').trim();
  const rKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const reasons: string[] = [];

  const ctx = hist.slice(-6).map((h) => `${h.sender === 'user' ? 'ผู้ใช้' : 'มีมี่'}: ${h.text || ''}`).join('\n');
  const prompt = ctx ? `${sys}\n\nบริบท:\n${ctx}\n\nข้อความล่าสุด:\n${msg}` : `${sys}\n\nข้อความล่าสุด:\n${msg}`;

  if (gKey) {
    const models = img ? ['gemini-2.5-flash', 'gemini-2.0-flash'] : ['gemini-2.5-flash', 'gemini-2.0-flash'];
    for (const m of models) {
      try {
        const parts: Record<string, unknown>[] = [{ text: prompt }];
        if (img) {
          const mime = img.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/)?.[1] || 'image/jpeg';
          const b64 = img.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
          parts.push({ inline_data: { mime_type: mime, data: b64 } });
        }
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(gKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts }] }),
        });
        const d = await r.json().catch(() => ({}));
        if (r.ok) {
          const t = d?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (t) return { reply: t, provider: img ? `Gemini Vision (${m})` : `Gemini (${m})` };
        }
        reasons.push(`${m}: HTTP ${r.status} ${d?.error?.message || ''}`.trim());
      } catch (e) {
        reasons.push(`${m}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  } else {
    reasons.push('ไม่พบ GEMINI_API_KEY ใน env');
  }

  if (qKey) {
    try {
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${qKey}` },
        body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages: [{ role: 'system', content: sys }, { role: 'user', content: msg }], temperature: 0.7, max_tokens: 600 }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        const t = d?.choices?.[0]?.message?.content?.trim();
        if (t) return { reply: t, provider: 'Groq' };
      }
      reasons.push(`Groq: HTTP ${r.status}`);
    } catch {}
  }

  if (rKey) {
    try {
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${rKey}` },
        body: JSON.stringify({ model: 'meta-llama/llama-3.3-70b-instruct:free', messages: [{ role: 'system', content: sys }, { role: 'user', content: prompt }], temperature: 0.7, max_tokens: 600 }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        const t = d?.choices?.[0]?.message?.content?.trim();
        if (t) return { reply: t, provider: 'OpenRouter' };
      }
      reasons.push(`OpenRouter: HTTP ${r.status}`);
    } catch {}
  }

  return {
    reply: `มีมี่รับทราบเรื่อง "${msg}" แล้วค่ะ ตอนนี้ยังเชื่อมต่อ AI หลักไม่ได้ (${reasons.join(' | ') || 'ไม่ทราบสาเหตุ'}) เบื้องต้นขอซักอาการก่อนนะคะ: อาการนี้เริ่มเป็นเมื่อไหร่ รุนแรงแค่ไหน และมีอาการฉุกเฉิน เช่น แน่นหน้าอกรุนแรง หายใจไม่ออก หน้าเบี้ยว หรือชักไหมคะ`,
    provider: 'โหมดสำรองมีมี่',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const msg = String(body.message || '').trim() || 'ช่วยซักอาการและดูแลสุขภาพให้หน่อยค่ะ';
    const img = body.imageBase64 ? String(body.imageBase64) : undefined;
    const iot = body.iotReading ? String(body.iotReading).trim() : '';
    const dept = body.department ? String(body.department).trim() : 'อายุรกรรมทั่วไป';
    const role = body.relationRole ? String(body.relationRole).trim() : 'friend';
    const hist = Array.isArray(body.history) ? (body.history as Turn[]) : [];
    const sys = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและซักอาการเชิงรุกของ G-LIFE (แผนก: ${dept}, โหมด: ${role}) ตอบภาษาไทยสุภาพ อบอุ่น ซักอาการต่อเป็นขั้นเป็นตอน วิเคราะห์รูปภาพหรือค่าสุขภาพอย่างระมัดระวัง และเตือนสัญญาณอันตรายที่ควรพบแพทย์ทันที`;
    const fullMsg = iot ? `${msg} [ค่าสุขภาพ: ${iot}]` : msg;
    const ai = await runBrain(sys, fullMsg, img, hist);
    try {
      await supabaseAdmin.from('glife_module_mimi_chats').insert({ user_id: body.userId || null, relation_role: role, encrypted_user_message: encryptForVault(fullMsg), encrypted_ai_reply: encryptForVault(ai.reply), ai_provider: ai.provider });
    } catch {}
    return NextResponse.json({ ok: true, reply: ai.reply, provider: ai.provider });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}