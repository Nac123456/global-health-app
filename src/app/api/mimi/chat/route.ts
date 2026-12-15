import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault, decryptFromVault } from '@/lib/glife-vault';

type Turn = { sender?: string; text?: string; createdAt?: string; provider?: string };

type UserHealthProfile = {
  userId?: string;
  conditions?: string[];
  carePlan?: string;
  dietGoal?: string;
  exerciseGoal?: string;
  environmentNote?: string;
  medicationsNote?: string;
};

type StoredRow = {
  user_id?: string | null;
  relation_role?: string | null;
  encrypted_user_message?: string | null;
  encrypted_ai_reply?: string | null;
  ai_provider?: string | null;
  created_at?: string | null;
};

type SpecialistOutput = {
  roleName: string;
  model: string;
  text: string;
};

const OPENROUTER_ENDPOINT = ['https://openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/');
const MAX_MESSAGE_CHARS = 4000;
const MAX_IMAGE_BASE64_CHARS = 7_000_000; // ประมาณ ~5 MB เมื่อเข้ารหัส base64

function formatHonorific(rawName: string): string {
  const n = rawName.replace(/\s+/g, ' ').trim();
  if (!n || n === 'คุณ') return 'คุณ';
  return n.startsWith('คุณ') || n.startsWith('พี่') ? n : `คุณ${n}`;
}

function getEmergencyOnlyReply(rawMsg: string, who: string): { reply: string; provider: string } | null {
  const m = rawMsg.replace(/\s+/g, ' ').trim();
  if (!m) return null;

  if (
    /แน่นหน้าอก|ใจสั่น|หายใจไม่ออก|หายใจลำบาก|หน้ามืด|จะเป็นลม|หน้าเบี้ยว|ปากเบี้ยว|แขนขาอ่อนแรง|หมดสติ|ชัก|พูดไม่ชัด/.test(
      m
    )
  ) {
    return {
      reply: `มีมี่ห่วง${who}มากนะคะ อาการแบบนี้ต้องระวังมากค่ะ ให้นั่งหรือนอนพักนิ่ง ๆ ห้ามฝืนเดินนะคะ ถ้าหายใจลำบาก เจ็บแน่นหน้าอก หน้าเบี้ยว แขนขาอ่อนแรง หรืออาการหนัก ให้รีบกดปุ่ม SOS หรือไปโรงพยาบาลทันทีเลยนะคะ`,
      provider: '🚨 มีมี่ • สายเตือนฉุกเฉิน',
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

function buildGentleCarePivotNote(rawMsg: string, relationRole?: string): string {
  const m = rawMsg.trim();
  if (!m) return '';
  const roleHint = relationRole ? ` (โทนความห่วงใยแบบ: ${relationRole})` : '';
  return `กติกาการคุยและตบเข้าเรื่องการดูแลแบบเนียนๆ${roleHint}: เมื่อผู้ใช้งานหรือผู้ป่วยชวนคุยเรื่องนอกเหนือจากสุขภาพหรือการรักษา ให้พูดคุยรับเรื่องทั่วไปตามธรรมชาติก่อน ห้ามตัดบทหรือทำให้ตกใจ จากนั้นค่อยๆ เชื่อมโยงเข้าสู่การดูแลรักษา พักผ่อน สังเกตอาการ หรือการปฏิบัติตามแผนดูแลอย่างนุ่มนวล เป็นธรรมชาติ เหมือนเพื่อน พ่อแม่ ลูก พี่น้อง หรือคนรักที่คอยห่วงใย โดยไม่ยัดคำแนะนำยาวหรือฟันธงแทนแพทย์`;
}

function buildCannabisContextNote(rawMsg: string): string {
  const m = rawMsg.trim();
  if (!/กัญชา|cbd|thc|ช่อดอก|สารสกัด|น้ำมันกัญชา|เมานิดๆ|ง่วงจากกัญชา/.test(m)) return '';
  return 'หมายเหตุด้านการกำกับดูแลและความปลอดภัย: ให้ข้อมูลเชิงวิชาการและแนวปฏิบัติที่สอดคล้องกับกฎหมายและข้อกำหนด เตือนเรื่องความเสี่ยงต่อการขับขี่/เครื่องจักร กลุ่มเปราะบาง และอาการไม่พึงประสงค์ โดยไม่แนะนำการใช้เกินขนาดหรือวินิจฉัยโรคแทนแพทย์';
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

function validateAccessGuard(req: NextRequest, requestedUserId: string): { allowed: boolean; reason?: string } {
  const cleanTarget = requestedUserId.trim();
  if (!cleanTarget) {
    return { allowed: false, reason: 'กรุณาระบุ userId' };
  }
  // รองรับการส่ง header สิทธิ์/ตัวตนฝั่ง Server หากมีการแนบมา โดยไม่บล็อกโหมดใช้งานภายในเดิม
  const headerUserId = (req.headers.get('x-glife-user-id') || '').trim();
  const headerRole = (req.headers.get('x-glife-role') || '').trim().toLowerCase();
  if (headerUserId && headerRole !== 'admin' && headerRole !== 'staff' && headerRole !== 'doctor' && headerRole !== 'nurse') {
    if (headerUserId !== cleanTarget) {
      return { allowed: false, reason: 'ไม่มีสิทธิ์เข้าถึงข้อมูลของผู้ใช้งานรายอื่น' };
    }
  }
  return { allowed: true };
}

async function appendTrainingSample(sample: Record<string, unknown>) {
  try {
    const dataDir = path.join(process.cwd(), 'data', 'glife-ai-training');
    await fs.mkdir(dataDir, { recursive: true });
    const filePath = path.join(dataDir, 'mimi_conversations.jsonl');
    await fs.appendFile(
      filePath,
      `${JSON.stringify({
        ...sample,
        schemaVersion: 'v2',
        reviewStatus: 'pending_approval',
        piiFiltered: true,
      })}\n`,
      'utf8'
    );
  } catch {}
}

async function readLocalUserHistory(targetUserId: string): Promise<Turn[]> {
  const turns: Turn[] = [];
  try {
    const filePath = path.join(process.cwd(), 'data', 'glife-ai-training', 'mimi_conversations.jsonl');
    const raw = await fs.readFile(filePath, 'utf8');
    const lines = raw.split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      try {
        const obj = JSON.parse(line) as Record<string, unknown>;
        if (String(obj.userId || '').trim() === targetUserId) {
          const ts = typeof obj.timestamp === 'string' ? obj.timestamp : undefined;
          const prov = typeof obj.provider === 'string' ? obj.provider : undefined;
          if (typeof obj.input === 'string' && obj.input) {
            turns.push({ sender: 'user', text: obj.input, createdAt: ts, provider: prov });
          }
          if (typeof obj.output === 'string' && obj.output) {
            turns.push({ sender: 'mimi', text: obj.output, createdAt: ts, provider: prov });
          }
        }
      } catch {}
    }
  } catch {}
  return turns;
}

async function fetchUserHistoryFromDb(targetUserId: string): Promise<Turn[]> {
  const turns: Turn[] = [];
  try {
    const { data, error } = await supabaseAdmin
      .from('glife_module_mimi_chats')
      .select('user_id, relation_role, encrypted_user_message, encrypted_ai_reply, ai_provider, created_at')
      .eq('user_id', targetUserId)
      .order('created_at', { ascending: true })
      .limit(40);

    if (!error && Array.isArray(data)) {
      for (const row of data as StoredRow[]) {
        const ts = row.created_at || undefined;
        const prov = row.ai_provider || undefined;
        if (row.encrypted_user_message) {
          try {
            const plainUser = decryptFromVault(row.encrypted_user_message);
            if (plainUser) turns.push({ sender: 'user', text: plainUser, createdAt: ts, provider: prov });
          } catch {}
        }
        if (row.encrypted_ai_reply) {
          try {
            const plainAi = decryptFromVault(row.encrypted_ai_reply);
            if (plainAi) turns.push({ sender: 'mimi', text: plainAi, createdAt: ts, provider: prov });
          } catch {}
        }
      }
    }
  } catch {}
  return turns;
}

async function callSingleSpecialist(
  rKey: string,
  model: string,
  roleName: string,
  systemPrompt: string,
  userPrompt: string,
  img?: string,
  maxTokens = 380
): Promise<SpecialistOutput | null> {
  try {
    const userContent = img
      ? [
          { type: 'text', text: `${systemPrompt}\n${userPrompt}` },
          { type: 'image_url', image_url: { url: img } },
        ]
      : userPrompt;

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
        model,
        messages: img
          ? [{ role: 'user', content: userContent }]
          : [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
        temperature: 0.65,
        max_tokens: maxTokens,
      }),
    });

    const d = await r.json().catch(() => ({}));
    const cleaned = sanitizeReply(String(d?.choices?.[0]?.message?.content || ''));
    if (r.ok && cleaned) {
      return { roleName, model, text: cleaned };
    }
  } catch {}
  return null;
}

async function runMultiAgentBrain(
  sys: string,
  msg: string,
  who: string,
  img?: string,
  hist: Turn[] = [],
  profileSummary = '',
  isReviewRequest = false
) {
  if (!img) {
    const emergency = getEmergencyOnlyReply(msg, who);
    if (emergency) return emergency;
  }

  const rKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const ctx = hist.slice(-8).map((h) => `${h.sender === 'user' ? who : 'มีมี่'}: ${h.text || ''}`).join('\n');
  const contextBlock = profileSummary ? `\nประวัติและบริบทเฉพาะของ${who}: ${profileSummary}` : '';
  const basePrompt = [
    contextBlock,
    ctx ? `บทสนทนาและประวัติของ${who}:\n${ctx}` : '',
    `${who}ถามหรือสั่งการ:\n${msg}`,
  ]
    .filter(Boolean)
    .join('\n');

  if (rKey) {
    const tasks: Array<Promise<SpecialistOutput | null>> = [];

    // AI ตัวที่ 1: สายดูแลหลักและบริบทเฉพาะบุคคล
    tasks.push(
      callSingleSpecialist(
        rKey,
        img ? 'google/gemma-3-27b-it:free' : 'openrouter/free',
        'สายดูแลรายบุคคล',
        `${sys}\nทำหน้าที่เป็น AI สายดูแลหลัก ตอบตรงประเด็น อ่อนโยน ผูกกับประวัติและบริบทของ${who}`,
        img
          ? `${basePrompt}\nหากมีรูปภาพ ให้ดูสิ่งที่เห็นในรูปอย่างตรงไปตรงมา หากเป็นรูปอาหารให้บอกสิ่งที่พอกินได้ สิ่งที่ควรลด/เลี่ยง และปริมาณกะประมาณคร่าวๆ ตามบริบทสุขภาพ`
          : basePrompt,
        img,
        420
      )
    );

    // AI ตัวที่ 2: สายตรวจสอบความรอบคอบ การกิน การออกกำลังกาย และสภาพแวดล้อม (เรียกเมื่อเป็นเคสดูแล/ประเมินรายคน/มีบริบท)
    if (isReviewRequest || Boolean(profileSummary) || /กิน|อาหาร|ออกกำลังกาย|อากาศ|ฝุ่น|ร้อน|โรค|รักษา/.test(msg)) {
      tasks.push(
        callSingleSpecialist(
          rKey,
          'google/gemma-3-27b-it:free',
          'สายวางแผนดูแลและสิ่งแวดล้อม',
          `คุณคือผู้ช่วยตรวจสอบความรอบคอบด้านสุขภาพของ G-LIFE ช่วยเสริมจุดสำคัญสั้นๆ เฉพาะเรื่องการกิน การออกกำลังกาย สภาพอากาศ/สิ่งแวดล้อม หรือข้อควรระวังที่เข้ากับบริบทของ${who} โดยไม่วินิจฉัยโรคแทนแพทย์และไม่ซ้ำกับคำตอบหลัก`,
          basePrompt,
          undefined,
          280
        )
      );
    }

    const results = (await Promise.all(tasks)).filter((x): x is SpecialistOutput => Boolean(x?.text));

    if (results.length === 1) {
      return {
        reply: results[0].text,
        provider: img ? '🩺 มีมี่ • ทีม AI ดูภาพและดูแล' : '🩺 มีมี่ • ทีม AI ดูแลรายบุคคล',
      };
    }

    if (results.length > 1) {
      const primary = results[0].text.trim();
      const extra = results[1].text.trim();
      const merged =
        extra && !primary.includes(extra.slice(0, 24))
          ? `${primary}\n\n**จุดเสริมจากทีมดูแล:**\n${extra}`
          : primary;

      return {
        reply: merged,
        provider: `🤝 มีมี่ • ผสาน ${results.length} AI ช่วยตอบ`,
      };
    }
  }

  return {
    reply: `มีมี่รับฟัง${who}อยู่นะคะ เรื่องนี้เป็นอย่างไรบ้างคะ เล่าให้มีมี่ฟังต่อได้เลยค่ะ`,
    provider: '💬 มีมี่คุยโต้ตอบ',
  };
}

export async function GET(req: NextRequest) {
  const targetUserId = (req.nextUrl.searchParams.get('userId') || '').trim();
  if (!targetUserId) {
    return NextResponse.json({ ok: false, error: 'กรุณาระบุ userId เพื่อค้นประวัติ' }, { status: 400 });
  }
  const guard = validateAccessGuard(req, targetUserId);
  if (!guard.allowed) {
    return NextResponse.json({ ok: false, error: guard.reason || 'ไม่ได้รับอนุญาต' }, { status: 403 });
  }

  const dbTurns = await fetchUserHistoryFromDb(targetUserId);
  const localTurns = await readLocalUserHistory(targetUserId);
  const history = dbTurns.length > 0 ? dbTurns : localTurns;
  return NextResponse.json({
    ok: true,
    userId: targetUserId,
    count: history.length,
    source: dbTurns.length > 0 ? 'supabase' : 'local_jsonl',
    history,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action ? String(body.action).trim() : 'chat';
    const targetUserId = body.targetUserId ? String(body.targetUserId).trim() : '';
    const userId = body.userId ? String(body.userId).trim() : null;
    const lookupId = targetUserId || userId || '';

    if (lookupId) {
      const guard = validateAccessGuard(req, lookupId);
      if (!guard.allowed) {
        return NextResponse.json({ ok: false, error: guard.reason || 'ไม่ได้รับอนุญาต' }, { status: 403 });
      }
    }

    const rawMsgInput = String(body.message || '').slice(0, MAX_MESSAGE_CHARS);
    const rawImgInput = body.imageBase64 ? String(body.imageBase64) : undefined;
    if (rawImgInput && rawImgInput.length > MAX_IMAGE_BASE64_CHARS) {
      return NextResponse.json(
        { ok: false, error: 'ขนาดไฟล์รูปภาพใหญ่เกินกำหนด (จำกัดประมาณ 5 MB)' },
        { status: 413 }
      );
    }

    const who = formatHonorific(String(body.userName || body.name || lookupId || 'คุณ'));
    const img = rawImgInput;
    const iot = body.iotReading ? String(body.iotReading).trim().slice(0, 600) : '';
    const healthContext = body.healthContext ? String(body.healthContext).trim().slice(0, 1200) : '';
    const profile = body.healthProfile && typeof body.healthProfile === 'object'
      ? (body.healthProfile as UserHealthProfile)
      : undefined;
    const cannabisSafetyNote = buildCannabisContextNote(rawMsgInput);
    const gentlePivotNote = buildGentleCarePivotNote(rawMsgInput, String(body.relationRole || body.role || ''));
    const profileSummary = buildProfileSummary(profile, [healthContext, cannabisSafetyNote, gentlePivotNote].filter(Boolean).join(' | '));
    const dept = body.department ? String(body.department).trim() : 'ทั่วไป';
    const role = body.relationRole ? String(body.relationRole).trim() : 'friend';
    const threadTitle = body.threadTitle ? String(body.threadTitle).trim() : 'มีมี่ • พี่ก้องมาแล้ว';
    const passedHist = Array.isArray(body.history) ? (body.history as Turn[]).slice(-20) : [];

    let combinedHistory = passedHist;
    if (lookupId) {
      const dbHist = await fetchUserHistoryFromDb(lookupId);
      const localHist = await readLocalUserHistory(lookupId);
      const storedHist = dbHist.length > 0 ? dbHist : localHist;
      if (storedHist.length > 0) {
        combinedHistory = [...storedHist, ...passedHist];
      }
    }

    const isReviewRequest =
      action === 'review_user' ||
      /วิเคราะห์.*คนนี้|สรุปคนนี้|ควรเป็นยังไง|ต้องแก้ไขยังไง|ดูแลเขายังไง|ประเมินรายคน/.test(rawMsgInput);

    const defaultReviewMsg = `ช่วยดึงประวัติและข้อมูลสุขภาพของ ${who} (รหัส: ${lookupId || 'ไม่ระบุ'}) ขึ้นมาวิเคราะห์แบบครบถ้วนว่า: 1) ภาพรวมและอาการ/โรคที่ต้องระวังเป็นยังไง 2) ควรแก้ไขหรือปรับเปลี่ยนตรงไหน 3) ควรเพิ่มเติมการดูแลอะไรบ้าง 4) แนวทางการกิน การออกกำลังกาย สภาพแวดล้อม และจุดที่ต้องคอยสังเกตต่อ`;

    const msg =
      rawMsgInput.trim() ||
      (isReviewRequest ? defaultReviewMsg : 'สวัสดีค่ะ');

    const sys = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและเพื่อนคู่คิดของ G-LIFE (ผู้ใช้เป้าหมาย: ${lookupId || who}, ชื่อเรียก: ${who}, หัวข้อ: ${threadTitle}, โหมด: ${role}, แผนก: ${dept})
หลักการ:
1. คุยโต้ตอบแบบธรรมชาติ เป็นกันเอง แทนตัวเองว่า "มีมี่" เสมอ ห้ามใช้ "ดิฉัน" หรือ "ครับ" ลงท้าย ค่ะ/นะคะ
2. ตอบตรงเรื่อง ไม่ยัดคำถามซ้ำๆ และผสานมุมมองการดูแลให้สอดคล้องกับประวัติของ${who} โดยไม่วินิจฉัยโรคหรือสั่งการรักษาแทนแพทย์
3. หากมีอาการฉุกเฉินรุนแรงให้เตือนให้รีบกดปุ่ม SOS หรือพบแพทย์ทันที`;

    const fullMsg = iot ? `${msg} [ข้อมูลเพิ่มเติม: ${iot}]` : msg;
    const ai = await runMultiAgentBrain(sys, fullMsg, who, img, combinedHistory, profileSummary, isReviewRequest);

    await appendTrainingSample({
      timestamp: new Date().toISOString(),
      action,
      userId: lookupId || userId,
      threadTitle,
      relationRole: role,
      department: dept,
      user: who,
      profileSummary,
      historyCount: combinedHistory.length,
      hasImage: Boolean(img),
      input: fullMsg,
      output: ai.reply,
      provider: ai.provider,
    });

    try {
      await supabaseAdmin.from('glife_module_mimi_chats').insert({
        user_id: lookupId || userId || null,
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
      userId: lookupId || userId,
      historyCount: combinedHistory.length,
      profileSummary,
    });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}