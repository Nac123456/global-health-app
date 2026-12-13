import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type Turn = { sender?: string; text?: string };

async function runBrain(sys: string, msg: string, img?: string, hist: Turn[] = []) {
  const qKey = (process.env.GROQ_API_KEY || '').trim();
  const rKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const gKey = (process.env.GEMINI_API_KEY || '').trim();
  const reasons: string[] = [];

  const ctx = hist.slice(-6).map((h) => `${h.sender === 'user' ? 'ผู้ใช้' : 'มีมี่'}: ${h.text || ''}`).join('\n');
  const prompt = ctx ? `${sys}\n\nบริบท:\n${ctx}\n\nข้อความล่าสุด:\n${msg}` : `${sys}\n\nข้อความล่าสุด:\n${msg}`;

  // 1. หากมีรูปภาพ -> ใช้ OpenRouter (openrouter/free)
  if (img && rKey) {
    try {
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rKey}`,
          'HTTP-Referer': 'https://global-health-app-seven.vercel.app',
          'X-Title': 'G-LIFE Global Care',
        },
        body: JSON.stringify({
          model: 'openrouter/free',
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: `${sys}\n\n${msg || 'ช่วยวิเคราะห์รูปภาพใบหน้าหรือเครื่องวัดความดันนี้ให้หน่อยค่ะ'}` },
              { type: 'image_url', image_url: { url: img } },
            ],
          }],
        }),
      });
      const d = await r.json().catch(() => ({}));
      const t = d?.choices?.[0]?.message?.content?.trim();
      if (r.ok && t) return { reply: t, provider: '📷 OpenRouter Vision' };
      reasons.push(`OR-Vision: ${r.status} ${d?.error?.message || ''}`.trim());
    } catch (e) {
      reasons.push(`OR-Vision: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 2. Groq (โมเดลเร็วและเสถียร)
  if (qKey && !img) {
    for (const gm of ['llama-3.1-8b-instant', 'llama-3.3-70b-versatile']) {
      try {
        const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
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
      } catch (e) {
        reasons.push(`Groq(${gm}): ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  // 3. OpenRouter (openrouter/free)
  if (rKey) {
    try {
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rKey}`,
          'HTTP-Referer': 'https://global-health-app-seven.vercel.app',
          'X-Title': 'G-LIFE Global Care',
        },
        body: JSON.stringify({
          model: 'openrouter/free',
          messages: [{ role: 'system', content: sys }, { role: 'user', content: prompt }],
          temperature: 0.75,
          max_tokens: 600,
        }),
      });
      const d = await r.json().catch(() => ({}));
      const t = d?.choices?.[0]?.message?.content?.trim();
      if (r.ok && t) return { reply: t, provider: '🌐 OpenRouter AI' };
      reasons.push(`OpenRouter: ${r.status} ${d?.error?.message || ''}`.trim());
    } catch (e) {
      reasons.push(`OpenRouter: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 4. Gemini สำรอง
  if (gKey) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(gKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      });
      const d = await r.json().catch(() => ({}));
      const t = d?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (r.ok && t) return { reply: t, provider: '✨ Gemini' };
      reasons.push(`Gemini: ${r.status} ${d?.error?.message || ''}`.trim());
    } catch (e) {
      reasons.push(`Gemini: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return {
    reply: `มีมี่รับทราบเรื่อง "${msg}" แล้วค่ะ (${reasons.join(' | ')}) เบื้องต้นพักผ่อนให้เพียงพอและดื่มน้ำสะอาดนะคะ มีอะไรเล่าให้มีมี่ฟังได้เสมอค่ะ 💖`,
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
    const sys = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและเพื่อนคู่คิดของ G-LIFE (แผนก: ${dept}, โหมด: ${role}) ตอบภาษาไทยสุภาพ อบอุ่น เป็นผู้หญิง ลงท้าย ค่ะ/นะคะ เสมอ หากคุยเล่นให้คุยตอบอย่างเป็นธรรมชาติ หากถามอาการหรือส่งภาพ/ค่าสุขภาพให้วิเคราะห์อย่างใส่ใจ`;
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