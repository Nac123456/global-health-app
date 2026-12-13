import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type ChatTurn = {
  sender?: 'user' | 'mimi' | string;
  text?: string;
};

async function runBrain(
  sysPrompt: string,
  userMessage: string,
  imageBase64?: string,
  history: ChatTurn[] = []
) {
  const gKey = process.env.GEMINI_API_KEY?.trim();
  const qKey = process.env.GROQ_API_KEY?.trim();
  const rKey = process.env.OPENROUTER_API_KEY?.trim();

  const historyText = history
    .slice(-6)
    .map((h) => `${h.sender === 'user' ? 'ผู้ใช้' : 'มีมี่'}: ${String(h.text || '').trim()}`)
    .filter(Boolean)
    .join('\n');

  const composedPrompt = historyText
    ? `${sysPrompt}\n\nบริบทการสนทนาล่าสุด:\n${historyText}\n\nข้อความล่าสุดจากผู้ใช้:\n${userMessage}`
    : `${sysPrompt}\n\nข้อความล่าสุดจากผู้ใช้:\n${userMessage}`;

  if (imageBase64 && gKey) {
    try {
      const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
      const mimeType = mimeMatch?.[1] || 'image/jpeg';
      const base64Data = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');

      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(gKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: composedPrompt },
                  {
                    inline_data: {
                      mime_type: mimeType,
                      data: base64Data,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.65,
              maxOutputTokens: 650,
            },
          }),
        }
      );

      if (r.ok) {
        const d = await r.json();
        const t = d?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (t) return { reply: t, provider: 'Gemini Vision' };
      }
    } catch {}
  }

  if (qKey) {
    try {
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${qKey}`,
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: sysPrompt },
            ...history.slice(-6).map((h) => ({
              role: h.sender === 'user' ? ('user' as const) : ('assistant' as const),
              content: String(h.text || ''),
            })),
            {
              role: 'user',
              content: imageBase64
                ? `${userMessage}\n(หมายเหตุ: ผู้ใช้แนบรูปภาพมาด้วย หากยังไม่ได้เห็นภาพโดยตรง ให้ช่วยซักถามรายละเอียดสิ่งที่เห็นในรูปหรืออาการร่วมเพิ่มเติม)`
                : userMessage,
            },
          ],
          temperature: 0.7,
          max_tokens: 650,
        }),
      });

      if (r.ok) {
        const d = await r.json();
        const t = d?.choices?.[0]?.message?.content?.trim();
        if (t) return { reply: t, provider: 'Groq' };
      }
    } catch {}
  }

  if (gKey) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(gKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: composedPrompt }] }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 650,
            },
          }),
        }
      );

      if (r.ok) {
        const d = await r.json();
        const t = d?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (t) return { reply: t, provider: 'Gemini' };
      }
    } catch {}
  }

  if (rKey) {
    try {
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rKey}`,
        },
        body: JSON.stringify({
          model: 'meta-llama/llama-3.3-70b-instruct:free',
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: composedPrompt },
          ],
          temperature: 0.7,
          max_tokens: 650,
        }),
      });

      if (r.ok) {
        const d = await r.json();
        const t = d?.choices?.[0]?.message?.content?.trim();
        if (t) return { reply: t, provider: 'OpenRouter' };
      }
    } catch {}
  }

  return {
    reply: `มีมี่รับทราบอาการ "${userMessage}" แล้วนะคะ ตอนนี้สัญญาณผู้ให้บริการ AI หลักกำลังเชื่อมต่อใหม่อีกครั้ง เบื้องต้นมีมี่ขอซักอาการเพิ่มเติมหน่อยค่ะ: อาการนี้เริ่มเป็นมานานหรือยัง ระดับความรุนแรงเป็นอย่างไร และมีอาการอื่นร่วมด้วยไหมคะ (หากมีอาการฉุกเฉิน เช่น แน่นหน้าอกรุนแรง หายใจไม่ออก หน้าเบี้ยว หรือชัก ให้รีบพบแพทย์หรือโทรฉุกเฉินทันทีนะคะ)`,
    provider: 'โหมดสำรองมีมี่',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const msg = String(body.message || '').trim();
    const img = body.imageBase64 ? String(body.imageBase64) : undefined;
    const iot = body.iotReading ? String(body.iotReading).trim() : '';
    const department = body.department ? String(body.department).trim() : 'อายุรกรรม / ดูแลสุขภาพทั่วไป';
    const relationRole = body.relationRole ? String(body.relationRole).trim() : 'friend';
    const history = Array.isArray(body.history) ? (body.history as ChatTurn[]) : [];

    const sysPrompt = [
      'คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและเพื่อนคู่คิดอัจฉริยะประจำระบบ G-LIFE Global Healthcare',
      'น้ำเสียงอบอุ่น สุภาพ เป็นกันเอง พูดภาษาไทยชัดเจน เข้าใจง่าย ไม่ใช้คำฟุ่มเฟือย',
      `แผนกที่เกี่ยวข้องในรอบนี้: ${department} | โหมดความสัมพันธ์: ${relationRole}`,
      'หน้าที่สำคัญ:',
      '1. วิเคราะห์ข้อความ อาการ ค่าเครื่องวัด/IoT หรือรูปภาพที่ส่งมาอย่างตรงประเด็นและระมัดระวังทางการแพทย์',
      '2. ทำงานเชิงรุกด้วยการซักถามคำถามติดตามที่จำเป็น (เช่น ระยะเวลาที่เป็น จุดที่ปวด/ผิดปกติ ระดับความรุนแรง ประวัติแพ้ยา/โรคประจำตัว หรือค่าความดัน/ชีพจร/อุณหภูมิ)',
      '3. หากมีรูปภาพ ให้บรรยายสิ่งที่สังเกตเห็นอย่างระมัดระวัง แนะนำมุมถ่ายภาพเพิ่มเติมหากภาพมืดหรือไกลเกินไป และชี้จุดที่ควรระวัง',
      '4. แนะนำการดูแลเบื้องต้นที่ปลอดภัย และเตือนสัญญาณอันตรายที่ควรรีบพบแพทย์ทันทีโดยไม่ฟันธงวินิจฉัยโรคแทนแพทย์',
    ].join('\n');

    const parts: string[] = [];
    if (msg) parts.push(msg);
    if (iot) parts.push(`[ค่าเครื่องวัด/IoT: ${iot}]`);
    if (img && !msg) parts.push('ช่วยวิเคราะห์รูปภาพที่แนบมานี้ พร้อมซักอาการที่เกี่ยวข้องให้ด้วยค่ะ');
    const combinedInput = parts.join('\n') || 'ช่วยดูแลและซักอาการเบื้องต้นให้หน่อยค่ะ';

    const ai = await runBrain(sysPrompt, combinedInput, img, history);

    try {
      await supabaseAdmin.from('glife_module_mimi_chats').insert({
        user_id: body.userId || null,
        relation_role: relationRole,
        encrypted_user_message: encryptForVault(combinedInput),
        encrypted_ai_reply: encryptForVault(ai.reply),
        ai_provider: ai.provider,
      });
    } catch {}

    return NextResponse.json({
      ok: true,
      reply: ai.reply,
      provider: ai.provider,
      department,
      hasImage: Boolean(img),
    });
  } catch (e: unknown) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}
