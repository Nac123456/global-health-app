import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type Turn = { sender?: string; text?: string };

const OPENROUTER_ENDPOINT = ['https://openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/');

async function runBrain(sys: string, msg: string, img?: string, hist: Turn[] = []) {
  const rKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const reasons: string[] = [];

  const ctx = hist.slice(-6).map((h) => `${h.sender === 'user' ? 'ผู้ใช้' : 'มีมี่'}: ${h.text || ''}`).join('\n');
  const prompt = ctx ? `${sys}\n\nบริบท:\n${ctx}\n\nข้อความล่าสุด:\n${msg}` : `${sys}\n\nข้อความล่าสุด:\n${msg}`;

  if (rKey) {
    const candidateModels = img
      ? ['google/gemma-3-27b-it:free', 'meta-llama/llama-3.2-11b-vision-instruct:free', 'openrouter/free']
      : ['google/gemma-3-27b-it:free', 'openrouter/free'];

    for (const mdl of candidateModels) {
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
            model: mdl,
            messages: img
              ? [{ role: 'user', content: userContent }]
              : [{ role: 'system', content: sys }, { role: 'user', content: prompt }],
            temperature: 0.7,
            max_tokens: 1200,
          }),
        });

        const d = await r.json().catch(() => ({}));
        const msgObj = d?.choices?.[0]?.message;
        const rawText = (msgObj?.content || msgObj?.reasoning || '').trim();

        if (r.ok && rawText) {
          return { reply: rawText, provider: img ? '📷 มีมี่ Vision AI' : '🌐 มีมี่ Cloud AI' };
        }
        reasons.push(`${mdl}: HTTP ${r.status}`);
      } catch (e) {
        reasons.push(`${mdl}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  } else {
    reasons.push('ไม่พบ OPENROUTER_API_KEY');
  }

  return {
    reply: `มีมี่รับทราบเรื่อง "${msg}" แล้วนะคะ 💖 หากมีอาการแน่นหน้าอกรุนแรง ใจสั่นมาก หรือหายใจไม่ออก ให้รีบกดปุ่ม SOS หรือไปโรงพยาบาลใกล้บ้านทันทีนะคะ (${reasons.join(' | ')})`,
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

    const sys = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและเพื่อนคู่คิดของ G-LIFE (แผนก: ${dept}, โหมด: ${role})
กฎสำคัญ:
1. เป็นผู้หญิง แทนตัวเองว่า "มีมี่" เสมอ (ห้ามใช้ "ดิฉัน" หรือ "ครับ") ลงท้าย ค่ะ/นะคะ อย่างอบอุ่นเป็นธรรมชาติ
2. หากคนไข้แจ้งอาการ "แน่นหน้าอก" หรือ "ใจสั่น" ให้ประเมินอย่างอ่อนโยน ซักอาการเพิ่มเติม (เป็นมานานแค่ไหน ร้าวไปแขน/กรามไหม) และเตือนให้รีบพบแพทย์หรือกดปุ่ม SOS หากอาการรุนแรง
3. หากส่งภาพใบหน้าหรือเครื่องวัดความดัน ให้อ่านค่าและอธิบายเข้าใจง่าย`;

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