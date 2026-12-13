import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type Turn = { sender?: string; text?: string };

const GROQ_ENDPOINT = ['https://api.groq.com', 'openai', 'v1', 'chat', 'completions'].join('/');
const OPENROUTER_ENDPOINT = ['https://openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/');

async function runBrain(sys: string, msg: string, img?: string, hist: Turn[] = []) {
  const qKey = (process.env.GROQ_API_KEY || '').trim();
  const rKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const reasons: string[] = [];

  const ctx = hist.slice(-6).map((h) => `${h.sender === 'user' ? 'ผู้ใช้' : 'มีมี่'}: ${h.text || ''}`).join('\n');
  const prompt = ctx ? `${sys}\n\nบริบท:\n${ctx}\n\nข้อความล่าสุด:\n${msg}` : `${sys}\n\nข้อความล่าสุด:\n${msg}`;

  // 1. Groq (โมเดลหลักที่เสถียรและเร็ว)
  if (qKey && !img) {
    for (const gm of ['llama-3.1-8b-instant', 'llama-3.3-70b-versatile']) {
      try {
        const r = await fetch(GROQ_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${qKey}` },
          body: JSON.stringify({
            model: gm,
            messages: [{ role: 'system', content: sys }, { role: 'user', content: prompt }],
            temperature: 0.75,
            max_tokens: 600,
          }),
        });
        const d = await r.json().catch(() => ({}));
        const t = d?.choices?.[0]?.message?.content?.trim();
        if (r.ok && t) return { reply: t, provider: `⚡ Groq (${gm})` };
        reasons.push(`Groq(${gm}): ${r.status} ${d?.error?.message || ''}`.trim());
      } catch (e) { reasons.push(`GroqErr: ${String(e)}`); }
    }
  }

  // 2. OpenRouter (รองรับทั้งคุยทั่วไปและวิเคราะห์รูปภาพผ่าน openrouter/free)
  if (rKey) {
    try {
      const userContent = img
        ? [
            { type: 'text', text: `${sys}\n\n${msg || 'ช่วยวิเคราะห์ภาพใบหน้าหรือเครื่องวัดความดันนี้ให้หน่อยค่ะ'}` },
            { type: 'image_url', image_url: { url: img } },
          ]
        : prompt;

      const r = await fetch(OPENROUTER_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rKey}`,
          'HTTP-Referer': 'https://global-health-app-seven.vercel.app',
          'X-Title': 'G-LIFE Global Care',
        },
        body: JSON.stringify({
          model: img ? 'google/gemma-3-27b-it:free' : 'openrouter/free',
          messages: img
            ? [{ role: 'user', content: userContent }]
            : [{ role: 'system', content: sys }, { role: 'user', content: prompt }],
          temperature: 0.75,
          max_tokens: 600,
        }),
      });
      const d = await r.json().catch(() => ({}));
      const t = d?.choices?.[0]?.message?.content?.trim();
      if (r.ok && t) return { reply: t, provider: img ? '📷 OpenRouter Vision' : '🌐 OpenRouter AI' };
      reasons.push(`OpenRouter: ${r.status} ${d?.error?.message || ''}`.trim());
    } catch (e) { reasons.push(`ORErr: ${String(e)}`); }
  }

  return {
    reply: `มีมี่รับทราบเรื่อง "${msg}" แล้วค่ะ (${reasons.join(' | ')}) พักผ่อนให้เพียงพอนะคะ มีอะไรให้มีมี่ช่วยบอกได้เสมอค่ะ 💖`,
    provider: 'โหมดสำรองมีมี่',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const msg = String(body.message || '').trim() || 'สวัสดีค่ะ';
    const img = body.imageBase64 ? String(body.imageBase64) : undefined;
    const iot = body.iotReading ? String(body.iotReading).trim() : '';
    const dept = body.department ? String(body.department).trim() : 'อายุรกรรมทั่วไป';
    const role = body.relationRole ? String(body.relationRole).trim() : 'friend';
    const hist = Array.isArray(body.history) ? (body.history as Turn[]) : [];
    const sys = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและเพื่อนคู่คิดของ G-LIFE (แผนก: ${dept}, โหมด: ${role}) ตอบภาษาไทยสุภาพ อบอุ่น เป็นผู้หญิง แทนตัวเองว่า "มีมี่" เสมอ (ห้ามใช้คำว่า "ดิฉัน" หรือ "ครับ") ลงท้าย ค่ะ/นะคะ อย่างเป็นธรรมชาติ หากคุยเล่นให้คุยตอบอย่างเป็นธรรมชาติ หากถามอาการหรือส่งภาพ/ค่าสุขภาพให้วิเคราะห์อย่างใส่ใจ`;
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