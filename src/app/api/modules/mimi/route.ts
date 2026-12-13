import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type Turn = { sender?: string; text?: string };

const OPENROUTER_ENDPOINT = ['https://openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/');

function getInstantCareReply(rawMsg: string, userName: string): { reply: string; provider: string } | null {
  const m = rawMsg.trim();
  if (!m) return null;

  if (/แน่นหน้าอก|ใจสั่น|หายใจไม่ออก|หน้ามืด|จะเป็นลม|หน้าเบี้ยว|ชัก/.test(m)) {
    return {
      reply: `มีมี่ห่วง${userName}มากนะคะ อาการแบบนี้ต้องระวังเป็นพิเศษค่ะ ให้นั่งหรือนอนพักนิ่งๆ ห้ามฝืนเดินนะคะ อาการรุนแรงหรือร้าวไปแขน/กรามไหมคะ ถ้าหายใจลำบากหรืออาการหนัก ให้รีบกดปุ่ม SOS หรือพาไปโรงพยาบาลใกล้บ้านทันทีเลยนะคะ`,
      provider: '🚨 มีมี่คัดกรองด่วน (0 วิ)',
    };
  }

  if (/คำแนะนำเชิงรุก|แนะนำเชิงรุก|ดูแลเชิงรุก|ขอคำแนะนำ/.test(m)) {
    return {
      reply: `มีมี่พร้อมดูแลเชิงรุกให้${userName}แล้วนะคะ ตอนนี้มีมี่ขอเช็ก 3 เรื่องสำคัญค่ะ: 1) วันนี้ดื่มน้ำสะอาดครบ 6-8 แก้วหรือยังคะ 2) นอนหลับพักผ่อนเพียงพอไหมคะ 3) มีอาการปวดเมื่อย เวียนหัว หรือความดันขึ้นไหมคะ ตอบข้อไหนก่อนก็ได้เลยค่ะ`,
      provider: '⚡ มีมี่แนะนำเชิงรุก',
    };
  }

  if (/ตัวร้อน|มีไข้|ไข้|ไอ|เจ็บคอ/.test(m)) {
    return {
      reply: `มีมี่รับทราบนะคะ มีตัวร้อนหรือเจ็บคอใช่ไหมคะ ลองวัดไข้ดูนะคะ ดื่มน้ำอุ่นหรือน้ำเปล่าบ่อยๆ พักผ่อนเยอะๆ ค่ะ ถ้าตัวร้อนจัด หายใจหอบ หรือซึมลง ให้รีบเช็ดตัวลดไข้และพบแพทย์นะคะ`,
      provider: '⚡ มีมี่ดูแลไว (0 วิ)',
    };
  }

  if (/ปวดหัว|เวียนหัว|มึนหัว|คลื่นไส้/.test(m)) {
    return {
      reply: `มีมี่อยู่ตรงนี้แล้วนะคะ ลองนั่งพักเงียบๆ หลับตาสักครู่ ค่อยๆ ลุกขึ้นช้าๆ นะคะ ปวดหรือเวียนหัวนานหรือยังคะ ถ้าตามัว แขนขาอ่อนแรง หรืออาเจียนไม่หยุด ให้รีบกดปุ่ม SOS หรือไปพบหมอทันทีนะคะ`,
      provider: '⚡ มีมี่ดูแลไว (0 วิ)',
    };
  }

  return null;
}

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

async function runBrain(sys: string, msg: string, userName: string, img?: string, hist: Turn[] = []) {
  if (!img) {
    const instant = getInstantCareReply(msg, userName);
    if (instant) return instant;
  }

  const rKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const ctx = hist.slice(-2).map((h) => `${h.sender === 'user' ? 'ผู้ใช้งาน' : 'มีมี่'}: ${h.text || ''}`).join('\n');
  const prompt = ctx ? `${sys}\nก่อนหน้า:\n${ctx}\nล่าสุด:\n${msg}` : `${sys}\nล่าสุด:\n${msg}`;

  if (rKey) {
    const candidateModels = img
      ? ['google/gemma-3-27b-it:free', 'openrouter/free']
      : ['openrouter/free', 'google/gemma-3-27b-it:free'];

    for (const mdl of candidateModels) {
      try {
        const userContent = img
          ? [
              { type: 'text', text: `${sys}\n${msg || 'ช่วยดูรูปนี้ให้หน่อยนะคะ'}` },
              { type: 'image_url', image_url: { url: img } },
            ]
          : prompt;

        const r = await fetch(OPENROUTER_ENDPOINT, {
          method: 'POST',
          signal: AbortSignal.timeout(3500),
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
            temperature: 0.5,
            max_tokens: 300,
          }),
        });

        const d = await r.json().catch(() => ({}));
        const contentText = sanitizeReply(String(d?.choices?.[0]?.message?.content || ''));

        if (r.ok && contentText) {
          return { reply: contentText, provider: img ? '📷 มีมี่ Vision AI' : '⚡ มีมี่ Fast AI' };
        }
      } catch {}
    }
  }

  return {
    reply: `มีมี่พร้อมดูแลเชิงรุกให้${userName}แล้วนะคะ ตอนนี้มีมี่ขอเช็ก 3 เรื่องสำคัญค่ะ: 1) วันนี้ดื่มน้ำสะอาดครบ 6-8 แก้วหรือยังคะ 2) นอนหลับพักผ่อนเพียงพอไหมคะ 3) มีอาการปวดเมื่อย เวียนหัว หรือความดันขึ้นไหมคะ ตอบข้อไหนก่อนก็ได้เลยค่ะ`,
    provider: '⚡ มีมี่ดูแลเชิงรุก',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const msg = String(body.message || '').trim() || 'สวัสดีค่ะ';
    const userName = String(body.userName || body.name || 'คุณ').trim() || 'คุณ';
    const img = body.imageBase64 ? String(body.imageBase64) : undefined;
    const iot = body.iotReading ? String(body.iotReading).trim() : '';
    const dept = body.department ? String(body.department).trim() : 'อายุรกรรมทั่วไป';
    const role = body.relationRole ? String(body.relationRole).trim() : 'friend';
    const hist = Array.isArray(body.history) ? (body.history as Turn[]) : [];

    const sys = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพของ G-LIFE (แผนก: ${dept}, โหมด: ${role}, ผู้ใช้: ${userName})
ตอบสั้น กระชับ ไว ภาษาไทยง่ายๆ เหมาะกับผู้สูงอายุ เด็ก และกลุ่มเปราะบาง แทนตัวเองว่า "มีมี่" เสมอ ห้ามใช้ "ดิฉัน" หรือ "ครับ" ลงท้าย ค่ะ/นะคะ ถามสั้นๆ 1 คำถามต่อครั้ง และเตือน SOS ทันทีหากมีอาการฉุกเฉิน`;

    const fullMsg = iot ? `${msg} [ค่าสุขภาพ: ${iot}]` : msg;
    const ai = await runBrain(sys, fullMsg, userName, img, hist);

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