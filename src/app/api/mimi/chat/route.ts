import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

type Turn = { sender?: string; text?: string };

type UserHealthProfile = {
  userId?: string;
  conditions?: string[];
  carePlan?: string;
  dietGoal?: string;
  exerciseGoal?: string;
  environmentNote?: string;
  medicationsNote?: string;
};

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

function buildProfileSummary(profile?: UserHealthProfile, fallbackContext = ''): string {
  if (!profile) return fallbackContext;
  const parts: string[] = [];
  if (Array.isArray(profile.conditions) && profile.conditions.length > 0) {
    parts.push(`โรคหรืออาการที่บันทึกไว้: ${profile.conditions.join(', ')}`);
  }
  if (profile.carePlan) parts.push(`แนวทางการดูแล/รักษาที่ได้รับ: ${profile.carePlan}`);
  if (profile.medicationsNote) parts.push(`ยาหรือข้อควรระวังเรื่องยา: ${profile.medicationsNote}`);
  if (profile.dietGoal) parts.push(`แนวทางการกินที่เน้น: ${profile.dietGoal}`);
  if (profile.exerciseGoal) parts.push(`แนวทางการออกกำลังกายที่เน้น: ${profile.exerciseGoal}`);
  if (profile.environmentNote) parts.push(`สภาพแวดล้อม/อากาศที่ต้องระวัง: ${profile.environmentNote}`);
  if (fallbackContext) parts.push(`บริบทเพิ่มเติม: ${fallbackContext}`);
  return parts.join(' | ');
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
  profileSummary = ''
) {
  if (!img) {
    const emergency = getEmergencyOnlyReply(msg, who);
    if (emergency) return emergency;
  }

  const rKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const ctx = hist.slice(-5).map((h) => `${h.sender === 'user' ? who : 'มีมี่'}: ${h.text || ''}`).join('\n');
  const contextBlock = profileSummary ? `\nประวัติและบริบทเฉพาะของ${who}: ${profileSummary}` : '';
  const prompt = [
    sys,
    contextBlock,
    ctx ? `บทสนทนาและประวัติล่าสุด:\n${ctx}` : '',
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
        const imageGuidance = img
          ? `\nหากมีรูปภาพ ให้ดูสิ่งที่เห็นในรูปอย่างตรงไปตรงมา หากเป็นรูปอาหารหรือสิ่งรอบตัว ให้เชื่อมโยงกับประวัติและข้อควรระวังของ${who} บอกสิ่งที่ควรทำ สิ่งที่ควรเลี่ยง และปริมาณหรือระดับที่เหมาะสมแบบกะประมาณ โดยย้ำว่าเป็นแนวทางดูแลเบื้องต้นที่ควรปรับตามคำแนะนำแพทย์`
          : '';

        const userContent = img
          ? [
              {
                type: 'text',
                text: `${sys}${contextBlock}${imageGuidance}\n${msg || 'ช่วยดูรูปนี้และให้คำแนะนำแบบเป็นกันเองหน่อยนะคะ'}`,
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
            max_tokens: 460,
          }),
        });

        const d = await r.json().catch(() => ({}));
        const contentText = sanitizeReply(String(d?.choices?.[0]?.message?.content || ''));

        if (r.ok && contentText) {
          return {
            reply: contentText,
            provider: img ? '🩺 มีมี่ Vision ดูแลรายบุคคล' : '🩺 มีมี่ดูแลรายบุคคล',
          };
        }
      } catch {}
    }
  }

  return {
    reply: `มีมี่รับฟัง${who}อยู่นะคะ เรื่องนี้เป็นอย่างไรบ้างคะ เล่าให้มีมี่ฟังต่อได้เลยค่ะ`,
    provider: '💬 มีมี่คุยโต้ตอบ',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const msg = String(body.message || '').trim() || 'สวัสดีค่ะ';
    const who = formatHonorific(String(body.userName || body.name || 'คุณ'));
    const userId = body.userId ? String(body.userId).trim() : null;
    const img = body.imageBase64 ? String(body.imageBase64) : undefined;
    const iot = body.iotReading ? String(body.iotReading).trim() : '';
    const healthContext = body.healthContext ? String(body.healthContext).trim() : '';
    const profile = body.healthProfile && typeof body.healthProfile === 'object'
      ? (body.healthProfile as UserHealthProfile)
      : undefined;
    const profileSummary = buildProfileSummary(profile, healthContext);
    const dept = body.department ? String(body.department).trim() : 'ทั่วไป';
    const role = body.relationRole ? String(body.relationRole).trim() : 'friend';
    const threadTitle = body.threadTitle ? String(body.threadTitle).trim() : 'มีมี่ • พี่ก้องมาแล้ว';
    const hist = Array.isArray(body.history) ? (body.history as Turn[]) : [];

    const sys = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและเพื่อนคู่คิดส่วนบุคคลของ G-LIFE (ผู้ใช้: ${userId || who}, ชื่อเรียก: ${who}, หัวข้อ: ${threadTitle}, โหมด: ${role}, แผนก: ${dept})
หลักการดูแลรายบุคคล:
1. คุยโต้ตอบแบบธรรมชาติ เป็นกันเอง เหมือนเพื่อนและผู้ช่วยที่คอยจำเรื่องของ${who}ได้ แทนตัวเองว่า "มีมี่" เสมอ ห้ามใช้ "ดิฉัน" หรือ "ครับ" ลงท้าย ค่ะ/นะคะ
2. เมื่อผู้ใช้ถามหรือเล่าเรื่องโรคที่เป็น การดูแล/รักษา การกิน การออกกำลังกาย หรือสภาพอากาศ/สิ่งแวดล้อมที่จะออกไปเจอ ให้ปรับคำแนะนำให้สอดคล้องกับประวัติของ${who} โดยไม่วินิจฉัยโรคหรือสั่งการรักษาแทนแพทย์ และไม่เดาข้อมูลที่ไม่มี
3. หากมีรูปภาพ ให้ช่วยดูสิ่งที่เห็นในรูปอย่างตรงไปตรงมา หากเป็นรูปอาหารให้บอกสิ่งที่พอกินได้ สิ่งที่ควรลด/เลี่ยง และปริมาณกะประมาณคร่าวๆ ตามบริบทสุขภาพ
4. หากมีอาการฉุกเฉินรุนแรงให้เตือนให้รีบกดปุ่ม SOS หรือพบแพทย์ทันที`;

    const fullMsg = iot ? `${msg} [ข้อมูลเพิ่มเติม: ${iot}]` : msg;
    const ai = await runBrain(sys, fullMsg, who, img, hist, profileSummary);

    await appendTrainingSample({
      timestamp: new Date().toISOString(),
      userId,
      threadTitle,
      relationRole: role,
      department: dept,
      user: who,
      profileSummary,
      hasImage: Boolean(img),
      input: fullMsg,
      output: ai.reply,
      provider: ai.provider,
    });

    try {
      await supabaseAdmin.from('glife_module_mimi_chats').insert({
        user_id: userId,
        relation_role: role,
        encrypted_user_message: encryptForVault(fullMsg),
        encrypted_ai_reply: encryptForVault(ai.reply),
        ai_provider: ai.provider,
      });
    } catch {}

    return NextResponse.json({
      ok: true,
      reply: ai.reply,
      provider: ai.provider,
      userId,
      profileSummary,
    });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}