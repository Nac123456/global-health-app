import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type Turn = { sender?: string; text?: string };

const OPENROUTER_ENDPOINT = ['https://openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/');

function formatHonorific(rawName: string): string {
  const n = rawName.replace(/\s+/g, ' ').trim();
  if (!n || n === 'คุณ') return 'คุณ';
  return n.startsWith('คุณ') || n.startsWith('พี่') ? n : `คุณ${n}`;
}

function getEmergencyOnlyReply(rawMsg: string, who: string): { reply: string; provider: string } | null {
  const m = rawMsg.replace(/\s+/g, ' ').trim();
  if (!m) return null;

  if (/แน่นหน้าอก|ใจสั่น|หายใจไม่ออก|หน้ามืด|จะเป็นลม|หน้าเบี้ยว|ชัก/.test(m)) {
    return {
      reply: `มีมี่ห่วง${who}มากนะคะ อาการแบบนี้ต้องระวังมากค่ะ ให้นั่งหรือนอนพักนิ่งๆ ห้ามฝืนเดินนะคะ ถ้าหายใจลำบากหรืออาการหนัก ให้รีบกดปุ่ม SOS หรือไปโรงพยาบาลทันทีเลยนะคะ`,
      provider: '🚨 มีมี่เตือนฉุกเฉิน',
    };
  }

  return null;
}

function sanitizeReply(raw: string): string {
  const txt = (raw || '').trim();
  if (!txt) return '';
  if (/here's a thinking process/i.test(txt) || /^\s*\d+\.\s*\*\*analyze user input/i.test(txt)) return '';
  const thaiChars = (txt.match(/[\u0E00-\u0E7F]/g) || []).length;
  if (thaiChars < 4) return '';
  return txt;
}

async function appendTrainingSample(sample: Record<string, unknown>) {
  try {
    const dataDir = path.join(process.cwd(), 'data', 'glife-ai-training');
    await fs.mkdir(dataDir, { recursive: true });
    const filePath = path.join(dataDir, 'mimi_conversations.jsonl');
    await fs.appendFile(filePath, `${JSON.stringify(sample)}\n`, 'utf8');
  } catch {}
}

async function runBrain(
  sys: string,
  msg: string,
  who: string,
  img?: string,
  hist: Turn[] = [],
  healthContext = ''
) {
  if (!img) {
    const emergency = getEmergencyOnlyReply(msg, who);
    if (emergency) return emergency;
  }

  const rKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const ctx = hist.slice(-4).map((h) => `${h.sender === 'user' ? who : 'มีมี่'}: ${h.text || ''}`).join('\n');
  const contextBlock = healthContext ? `\nบริบทสุขภาพและข้อควรระวังของ${who}: ${healthContext}` : '';
  const prompt = [
    sys,
    contextBlock,
    ctx ? `บทสนทนาล่าสุด:\n${ctx}` : '',
    `${who}ถามหรือเล่าว่า:\n${msg}`,
  ]
    .filter(Boolean)
    .join('\n');

  if (rKey) {
    const candidateModels = img
      ? ['google/gemma-3-27b-it:free', 'openrouter/free']
      : ['openrouter/free', 'google/gemma-3-27b-it:free'];

    for (const mdl of candidateModels) {
      try {
        const foodInstruction = img
          ? `\nหากเป็นรูปอาหาร ให้ช่วยดูสิ่งที่เห็นในรูป และจัดคำตอบเป็น 3 ส่วนสั้นๆ อ่านง่าย:\n1) อะไรกินได้ / พอดี\n2) อะไรควรลดหรือเลี่ยง\n3) ปริมาณกะประมาณคร่าวๆ (เช่น ส้มประมาณ 2-3 กลีบ) โดยย้ำว่าเป็นแนวทางกะประมาณที่ควรปรับตามค่าสุขภาพจริงและคำแนะนำแพทย์`
          : '';

        const userContent = img
          ? [
              {
                type: 'text',
                text: `${sys}${contextBlock}${foodInstruction}\n${msg || 'ช่วยดูรูปนี้และให้คำแนะนำแบบเป็นกันเองหน่อยนะคะ'}`,
              },
              { type: 'image_url', image_url: { url: img } },
            ]
          : prompt;

        const r = await fetch(OPENROUTER_ENDPOINT, {
          method: 'POST',
          signal: AbortSignal.timeout(5500),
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
            max_tokens: 420,
          }),
        });

        const d = await r.json().catch(() => ({}));
        const contentText = sanitizeReply(String(d?.choices?.[0]?.message?.content || ''));

        if (r.ok && contentText) {
          return {
            reply: contentText,
            provider: img ? '🥗 มีมี่ Vision ดูแลอาหาร' : '💬 มีมี่คุยโต้ตอบ',
          };
        }
      } catch {}
    }
  }

  return {
    reply: `มีมี่ฟัง${who}อยู่นะคะ เรื่องนี้เป็นอย่างไรบ้างคะ เล่าให้มีมี่ฟังต่อได้เลยค่ะ`,
    provider: '💬 มีมี่คุยโต้ตอบ',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const msg = String(body.message || '').trim() || 'สวัสดีค่ะ';
    const who = formatHonorific(String(body.userName || body.name || 'คุณ'));
    const img = body.imageBase64 ? String(body.imageBase64) : undefined;
    const iot = body.iotReading ? String(body.iotReading).trim() : '';
    const healthContext = body.healthContext ? String(body.healthContext).trim() : '';
    const dept = body.department ? String(body.department).trim() : 'ทั่วไป';
    const role = body.relationRole ? String(body.relationRole).trim() : 'friend';
    const threadTitle = body.threadTitle ? String(body.threadTitle).trim() : 'มีมี่ • พี่ก้องมาแล้ว';
    const hist = Array.isArray(body.history) ? (body.history as Turn[]) : [];

    const sys = `คุณคือ "มีมี่" เพื่อนคู่คิดและผู้ช่วยดูแลของ G-LIFE (หัวข้อ: ${threadTitle}, โหมด: ${role}, แผนก: ${dept}, คู่สนทนา: ${who})
หลักการ:
1. คุยโต้ตอบแบบธรรมชาติ เป็นกันเอง เหมือนเพื่อนคุยกัน ถามอะไรตอบตรงเรื่องนั้น ไม่ต้องยัดคำถามหลายข้อติดกัน
2. ใช้ภาษาไทยล้วนที่อ่านง่าย ฟังแล้วสบายหู แทนตัวเองว่า "มีมี่" เสมอ ห้ามใช้ "ดิฉัน" หรือ "ครับ" ลงท้าย ค่ะ/นะคะ
3. ถ้ามีรูปภาพให้ช่วยดูสิ่งที่เห็นในรูปอย่างตรงไปตรงมา หากเป็นรูปอาหารให้บอกสิ่งที่กินได้ สิ่งที่ควรลด/เลี่ยง และปริมาณกะประมาณคร่าวๆ ตามบริบทสุขภาพ โดยไม่ฟันธงแทนแพทย์หรือชั่งน้ำหนักแม่นยำจากภาพ
4. หากมีอาการฉุกเฉินรุนแรงให้เตือนให้รีบกดปุ่ม SOS หรือพบแพทย์ทันที`;

    const fullMsg = iot ? `${msg} [ข้อมูลเพิ่มเติม: ${iot}]` : msg;
    const ai = await runBrain(sys, fullMsg, who, img, hist, healthContext);

    await appendTrainingSample({
      timestamp: new Date().toISOString(),
      threadTitle,
      relationRole: role,
      department: dept,
      user: who,
      healthContext,
      hasImage: Boolean(img),
      input: fullMsg,
      output: ai.reply,
      provider: ai.provider,
    });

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