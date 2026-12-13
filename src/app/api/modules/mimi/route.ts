import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type Turn = { sender?: string; text?: string };

const OPENROUTER_ENDPOINT = ['https://openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/');

function sanitizeReply(raw: string): string {
  const txt = (raw || '').trim();
  if (!txt) return '';
  if (/here's a thinking process/i.test(txt) || /^\s*\d+\.\s*\*\*analyze user input/i.test(txt)) {
    return '';
  }
  const thaiChars = (txt.match(/[\u0E00-\u0E7F]/g) || []).length;
  if (thaiChars < 6) {
    return '';
  }
  return txt;
}

async function runBrain(sys: string, msg: string, img?: string, hist: Turn[] = []) {
  const rKey = (process.env.OPENROUTER_API_KEY || '').trim();

  const ctx = hist.slice(-6).map((h) => `${h.sender === 'user' ? 'ผู้ใช้งาน' : 'มีมี่'}: ${h.text || ''}`).join('\n');
  const prompt = ctx ? `${sys}\n\nเรื่องที่คุยก่อนหน้า:\n${ctx}\n\nข้อความล่าสุด:\n${msg}` : `${sys}\n\nข้อความล่าสุด:\n${msg}`;

  if (rKey) {
    const candidateModels = img
      ? ['google/gemma-3-27b-it:free', 'meta-llama/llama-3.2-11b-vision-instruct:free', 'openrouter/free']
      : ['google/gemma-3-27b-it:free', 'openrouter/free'];

    for (const mdl of candidateModels) {
      try {
        const userContent = img
          ? [
              { type: 'text', text: `${sys}\n\n${msg || 'ช่วยดูรูปภาพนี้ให้หน่อยนะคะ'}` },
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
            model: mdl,
            messages: img
              ? [{ role: 'user', content: userContent }]
              : [{ role: 'system', content: sys }, { role: 'user', content: prompt }],
            temperature: 0.65,
            max_tokens: 900,
          }),
        });

        const d = await r.json().catch(() => ({}));
        const contentText = sanitizeReply(String(d?.choices?.[0]?.message?.content || ''));

        if (r.ok && contentText) {
          return { reply: contentText, provider: img ? '📷 มีมี่ Vision AI' : '🌐 มีมี่ Cloud AI' };
        }
      } catch {}
    }
  }

  return {
    reply: `มีมี่อยู่ตรงนี้แล้วนะคะ ไม่ต้องกังวลนะ ตอนนี้มีอาการไม่สบายตรงไหนหรือเปล่าคะ บอกมีมี่ได้เลยค่ะ ถ้าแน่นหน้าอก หายใจไม่ออก หรือเวียนหัวมาก ให้รีบกดปุ่ม SOS หรือบอกคนใกล้ตัวพาไปหาหมอนะคะ`,
    provider: 'มีมี่ดูแลใกล้ชิด',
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

    const sys = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพของ G-LIFE (แผนก: ${dept}, โหมด: ${role})
หลักการสำคัญ:
1. พูดภาษาไทยง่ายๆ สุภาพ อบอุ่น อ่อนโยน เหมาะกับผู้สูงอายุ เด็ก และกลุ่มเปราะบาง ไม่ใช้ศัพท์แพทย์ยากๆ และไม่ใช้ภาษาอังกฤษปน
2. แทนตัวเองว่า "มีมี่" เสมอ ห้ามใช้คำว่า "ดิฉัน" หรือ "ครับ" ลงท้าย ค่ะ/นะคะ อย่างเป็นกันเอง
3. ถามคำถามสั้นๆ ทีละ 1-2 ข้อ เพื่อให้ผู้สูงอายุหรือเด็กตอบตามได้ง่าย ไม่สับสน
4. หากมีอาการแน่นหน้าอก ใจสั่นแรง หายใจลำบาก หน้ามืด หรือไข้สูงมาก ให้เตือนด้วยถ้อยคำที่ชัดเจน ใจเย็น และแนะนำให้รีบพบแพทย์หรือกดปุ่ม SOS ทันที`;

    const fullMsg = iot ? `${msg} [ค่าสุขภาพ: ${iot}]` : msg;
    const ai = await runBrain(sys, fullMsg, img, hist);

    try {
      await supabaseAdmin.from('glife_module_mimi_chats').insert({
        user_id: body.userId || null,
        relation_role: role,
        encrypted_user_message: encryptForVault(fullMsg),
        encrypted_ai_reply: encryptForVault(ai.reply),
        ai_provider: ai.provider,
      });
    } catch {}

    return NextResponse.json({ ok: true, reply: ai.reply, provider: ai.provider });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}