import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault, decryptFromVault } from '@/lib/glife-vault';

type Turn = { sender: string; text: string; createdAt?: string; provider?: string };
type ReplyLang = 'th' | 'en';

type UserHealthProfile = {
  userId?: string;
  conditions?: string[];
  carePlan?: string;
  dietGoal?: string;
  exerciseGoal?: string;
  environmentNote?: string;
  medicationsNote?: string;
};

type MemberVoiceProfile = {
  age?: number;
  gender?: string;
  identity?: string;
  isElderly?: boolean;
  isVulnerable?: boolean;
  preferredVoiceTone?: string;
  lastSeenAt?: string;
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

type LearnedSample = {
  modeTag: string;
  input: string;
  output: string;
};

const OPENROUTER_ENDPOINT = ['https://openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/');
const MIMI_LABEL = 'มีมี่';
const TEXT_MODELS_CHAIN = [
  'openrouter/free',
  'google/gemma-3-27b-it:free',
  'meta-llama/llama-3.3-70b-instruct:free',
];

function resolveTargetLocale(body: Record<string, unknown>): string {
  const savedUserLang = String(body?.savedUserLang || '').trim();
  const deviceLocale = String(body?.deviceLocale || '').trim();
  const locale = String(body?.locale || '').trim();
  const language = String(body?.language || '').trim();
  return savedUserLang || deviceLocale || locale || language || 'th-TH';
}

function resolveReplyLang(body: Record<string, unknown>): ReplyLang {
  const raw = resolveTargetLocale(body).toLowerCase();
  if (raw === 'th' || raw.startsWith('th-') || raw.includes('ไทย') || raw.includes('thb')) {
    return 'th';
  }
  if (raw === 'en' || raw.startsWith('en-') || raw.includes('english') || raw.includes('usd')) {
    return 'en';
  }
  return 'en';
}

function stripUuid(raw: string): string {
  return String(raw || '')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '')
    .replace(/\b[0-9a-f]{16,}\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTyposForTriage(raw: string): string {
  let t = stripUuid(raw);
  if (!t) return '';

  t = t
    .replace(/ปวด\s*หัว|ปวดห้ว|ปวดหว|ปวดหัวๆ+/g, 'ปวดหัว')
    .replace(/ปวด\s*คอ|ปวดค๊อ|ปวดคอๆ+/g, 'ปวดคอ')
    .replace(/ปวด\s*ขา|ปวดข๊า|ปวดขาๆ+/g, 'ปวดขา')
    .replace(/ปวด\s*ฟัน|ปวดฟ้น|ปวดฟันๆ+/g, 'ปวดฟัน')
    .replace(/ปวด\s*หลัง|ปวดหล้ง|ปวดหลังๆ+/g, 'ปวดหลัง')
    .replace(/ปวด\s*ท้อง|ปวดท๊อง|ปวดท้องๆ+/g, 'ปวดท้อง')
    .replace(/ม่ายมีแรง|ไมมีแรง|ไม่มีแรว|อ่อนแรว|หมดแรว/g, 'ไม่มีแรง')
    .replace(/เวียนห้ว|มึนห้ว|วิงเวียนๆ+/g, 'เวียนหัว')
    .replace(/ทำงัย|ทำงาย|ทำงัยดี|ทำงายดี/g, 'ทำไง')
    .replace(/คถ|คิดถุง|คิดถึงๆ+/g, 'คิดถึง')
    .replace(/^คับ$|^ครับๆ+$|^ค๊าบ$/i, 'ครับ')
    .replace(/ปวด{2,}/g, 'ปวด');

  return t.replace(/\s+/g, ' ').trim();
}

function isGreetingOrNameOnly(cleanText: string): boolean {
  const t = cleanText.trim();
  if (!t) return true;
  return /^(สวัสดี|ทัก|หวัดดี|ดีจ้า|ดีค่ะ|มี่|มี่โดเรมี่|โดเรมี|เปิดแอปกลับมาแล้ววันนี้สวัสดีค่ะ|หวัดดีค่ะหายไปเลย|ทักนะ|hi|hello|hey)(\s*(ค่ะ|คะ|นะ|จ้า|พี่ก้อง|มีมี่|mimi))*$/i.test(
    t
  );
}

function hasExplicitHealthOrSymptomCue(cleanText: string): boolean {
  const t = cleanText.trim();
  if (!t) return false;
  if (/ไม่มีไข้|ไม่เป็นไข้|ไข้ลดแล้ว|ไม่ได้ป่วย|ไม่ป่วย|สบายดี|ไม่มีอาการ/.test(t)) return false;
  return /ปวด|ไข้|ตัวร้อน|ไอ|เจ็บคอ|คัดจมูก|น้ำมูก|เวียนหัว|มึนหัว|บ้านหมุน|ไม่มีแรง|อ่อนแรง|ชา|บวม|ผื่น|คัน|คลื่นไส้|อาเจียน|ท้องเสีย|ถ่ายเหลว|แน่นหน้าอก|ใจสั่น|หายใจไม่ออก|หน้ามืด|จะเป็นลม|ความดัน|ชีพจร|น้ำตาล|ออกซิเจน|ค่าน้ำตาล|ค่าความดัน|iot|วัดค่า|กินยา|ทายา|หมอ|พยาบาล|โรงพยาบาล|อาหาร|กิน|ของทอด|ของมัน|หวาน|เค็ม|วิเคราะห์/i.test(
    t
  );
}

function isAffectionOrCasualChat(cleanText: string, hasImage = false): boolean {
  if (hasImage) return false;
  const t = cleanText.trim();
  if (!t) return false;
  if (
    /คิดถึง|คุยกันหน่อย|คุยเล่น|คุยแบบปกติ|อยากคุย|มาคุยกัน|คุยชวนคุย|ไม่มีเพื่อน|เหงา|ไม่มีไข้|ไม่ได้ป่วย|ไม่ป่วย|สบายดี|ชิลๆ|ว่างๆ|เล่าให้ฟัง|งอน|น้อยใจ|เหนื่อยใจ|เบื่อๆ|อารมณ์ดี|ดีใจ|ครับ/i.test(
      t
    )
  ) {
    return true;
  }
  return !hasExplicitHealthOrSymptomCue(t) && !isGreetingOrNameOnly(t);
}

function detectConversationModeTag(cleanText: string, hasImage: boolean): string {
  if (/แน่นหน้าอก|ใจสั่น|หายใจไม่ออก|หน้ามืด|จะเป็นลม|หน้าเบี้ยว|ชัก|ทรุด/.test(cleanText)) {
    return 'emergency_alert';
  }
  if (/ความดัน|ชีพจร|sys|dia|iot/i.test(cleanText)) {
    return 'iot_vitals';
  }
  if (hasImage) {
    return 'visual_care';
  }
  if (isAffectionOrCasualChat(cleanText, hasImage) || isGreetingOrNameOnly(cleanText)) {
    return 'casual_companion';
  }
  if (hasExplicitHealthOrSymptomCue(cleanText)) {
    return 'symptom_triage';
  }
  return 'casual_companion';
}

function isContinuationOrNarrativePhrase(cleanText: string): boolean {
  const t = cleanText.trim();
  if (!t) return false;
  return /^(กำลังจะ|เดี๋ยวต่อ|ก่อนหน้านี้|เมื่อกี้|เมื่อเช้า|เมื่อคืน|วันนี้มี|ตอนนี้มี|ดีขึ้น|แย่ลง|หายแล้ว)/i.test(
    t
  ) || t.length <= 28;
}

function extractCoreSymptomLabel(text: string): string {
  const clean = normalizeTyposForTriage(text);
  if (isAffectionOrCasualChat(clean, false) || isGreetingOrNameOnly(clean)) return '';

  const matches: string[] = [];
  if (/ปวดหัว|ปวดศีรษะ|เวียนหัว|มึนหัว|บ้านหมุน|ไมเกรน/.test(clean)) matches.push('ปวดหัว');
  if (!/ไม่มีไข้|ไม่เป็นไข้|ไข้ลดแล้ว/.test(clean) && /มีไข้|ตัวร้อน|ไข้ขึ้น|ไข้/.test(clean)) {
    matches.push('มีไข้');
  }
  if (/ปวดฟัน|เสียวฟัน|ปวดเหงือก|เหงือกบวม|ฟันผุ|ฟันโยก/.test(clean)) matches.push('ปวดฟันเหงือก');
  if (/ไม่มีแรง|อ่อนแรง|แรงตก|ยกไม่ขึ้น|เดินเซ|ทรุด/.test(clean)) matches.push('ไม่มีแรง');
  if (/ปวดขา|ขา|เข่า|น่อง|สะโพก/.test(clean)) matches.push('อาการที่ขา');
  if (/ปวดคอ|ต้นคอ|บ่า|ไหล่|คอเคล็ด|คอแข็ง/.test(clean)) matches.push('ปวดคอบ่า');
  if (/ไอ|เจ็บคอ|คัดจมูก|น้ำมูก/.test(clean)) matches.push('ไอเจ็บคอ');
  if (/ปวดท้อง|จุกเสียด|แน่นท้อง|คลื่นไส้|อาเจียน|ท้องเสีย|ถ่ายเหลว/.test(clean)) {
    matches.push('อาการทางท้อง');
  }
  if (/ปวดหลัง|ปวดเอว|ปวดเข่า|ปวดข้อ|ปวดเมื่อย|เคล็ด/.test(clean)) matches.push('ปวดเมื่อย');
  if (/ความดัน|ชีพจร|sys|dia|iot/i.test(clean)) matches.push('ค่าตรวจวัดIoT');

  if (matches.length > 0) return matches.slice(0, 2).join(' และ ');
  if (
    hasExplicitHealthOrSymptomCue(clean) &&
    !isContinuationOrNarrativePhrase(clean) &&
    clean.length <= 24
  ) {
    return clean;
  }
  return '';
}

function dedupeRecentTurns(hist: Turn[]): Turn[] {
  const seen = new Set<string>();
  const out: Turn[] = [];
  for (const t of hist || []) {
    const sender = String(t.sender || '');
    const text = normalizeTyposForTriage(String(t.text || ''));
    if (!text) continue;
    const key = `${sender}::${text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...t, text });
  }
  return out;
}

function buildVoiceToneGuidance(member?: MemberVoiceProfile): {
  voiceHint: string;
  voiceBadge: string;
} {
  if (!member) {
    return {
      voiceHint: 'โทนเสียง: อ่อนโยน นุ่มนวล สดใส เป็นกันเอง พูดชัด ฟังสบาย ไม่แข็งเป็นหุ่นยนต์',
      voiceBadge: 'เสียงละมุนเป็นกันเอง',
    };
  }

  const parts: string[] = [];
  if (member.isElderly || (typeof member.age === 'number' && member.age >= 60)) {
    parts.push('พูดจังหวะช้าลง ชัดเจน อบอุ่น ให้เกียรติ ไม่ใช้ศัพท์เทคนิคซับซ้อน');
  } else if (typeof member.age === 'number' && member.age <= 22) {
    parts.push('พูดคุยเป็นกันเอง สดใส ฟังง่าย ไม่เกร็ง');
  }

  if (member.isVulnerable) {
    parts.push('เน้นความปลอบโยน ระมัดระวังเป็นพิเศษ และเช็กความปลอดภัยอย่างนุ่มนวล');
  }

  if (member.identity || member.gender) {
    parts.push(
      `ปรับโทนความละมุนให้เข้ากับตัวตนผู้ใช้งาน (${[member.gender, member.identity].filter(Boolean).join(', ')})`
    );
  }

  if (member.preferredVoiceTone) {
    parts.push(`โทนเสียงที่ชอบคุย: ${member.preferredVoiceTone}`);
  }

  return {
    voiceHint: parts.length ? `โทนเสียงและสไตล์การพูด: ${parts.join(' / ')}` : 'โทนเสียง: อ่อนโยน นุ่มนวล เป็นกันเอง',
    voiceBadge: member.preferredVoiceTone || (member.isElderly ? 'เสียงอบอุ่นชัดเจน' : 'เสียงละมุนตรงใจ'),
  };
}

function detectAwayDays(member?: MemberVoiceProfile, hist: Turn[] = []): number {
  if (member?.lastSeenAt) {
    const ms = Date.now() - Date.parse(member.lastSeenAt);
    if (Number.isFinite(ms) && ms > 0) return Math.floor(ms / (1000 * 60 * 60 * 24));
  }
  const lastTurn = [...(hist || [])].reverse().find((t) => t.createdAt);
  if (lastTurn?.createdAt) {
    const ms = Date.now() - Date.parse(lastTurn.createdAt);
    if (Number.isFinite(ms) && ms > 0) return Math.floor(ms / (1000 * 60 * 60 * 24));
  }
  return 0;
}

function buildAbsenceGreetingReply(
  who: string,
  role: string,
  prevContext: string,
  awayDays: number,
  lang: ReplyLang = 'th'
): string {
  const isLongAway = awayDays >= 2 || role === 'away_check';

  if (lang === 'en') {
    const followUp = prevContext
      ? `How is ${who} doing with ${prevContext} from earlier?`
      : `Is ${who} in a good mood today, or do you have any good news to share with Mimi?`;
    if (isLongAway) {
      return `Been away for a bit, ${who}! Mimi missed you. Have you had your meals and enough rest? ${followUp}`;
    }
    return `Hi ${who}! Mimi is right here and ready to chat comfortably with you. ${followUp}`;
  }

  const symptomFollowUp = prevContext
    ? `แล้วเรื่อง ${prevContext} ของวันก่อนเป็นยังไงบ้างคะ`
    : 'วันนี้อารมณ์ดีไหมคะ หรือวันนี้มีเรื่องดีๆ อะไรจะเล่าให้มีมี่ฟังไหมคะ';

  if (isLongAway) {
    if (/lover|partner|crush/i.test(role)) {
      return `หายไปเลยนะเนี่ย คิดถึงนะ${who} วันนี้อารมณ์ดีไหมคะ กินข้าวหรือยัง พักผ่อนพอไหมคะ ${symptomFollowUp}`;
    }
    if (/parent|mom|dad/i.test(role)) {
      return `หายหน้าไปหลายวันเลยนะ เป็นยังไงบ้างลูก กินข้าวครบไหม อากาศช่วงนี้ดูแลตัวเองด้วยนะ ${symptomFollowUp}`;
    }
    if (/child|kid/i.test(role)) {
      return `หายไปเลยนะ${who} วันนี้เป็นไงบ้างคะ พักผ่อนพอไหมคะ อย่าลืมดูแลสุขภาพนะ ${symptomFollowUp}`;
    }
    if (/sibling/i.test(role)) {
      return `หายไปเลยนะ ช่วงนี้เป็นไงบ้าง ทำงานหนักไปไหม อย่าหักโหมนะ ${symptomFollowUp}`;
    }
    return `เฮ้ย หายไปเลยนะเนี่ย สบายดีไหม ช่วงนี้เป็นยังไงบ้าง พักผ่อนพอเปล่าคะ ${symptomFollowUp}`;
  }

  return `สวัสดีค่ะ${who} มีมี่อยู่ตรงนี้พร้อมคุยกับ${who}แบบสบายๆ แล้วนะคะ วันนี้อารมณ์ดีไหมคะ หรือวันนี้มีเรื่องดีๆ อะไรจะเล่าให้มีมี่ฟังไหมคะ`;
}

function buildQuickReplies(
  prevContext: string,
  isGreeting: boolean,
  isCasualChat: boolean,
  lang: ReplyLang = 'th'
): string[] {
  if (lang === 'en') {
    if (isCasualChat) {
      return ['In a good mood today', 'Let us chat casually', 'Share project updates'];
    }
    if (isGreeting && prevContext) {
      return [`${prevContext} feels better`, 'Chatting normally today', 'In a good mood today'];
    }
    if (isGreeting) {
      return ['In a good mood today', 'Not feeling well today', 'Check blood pressure / vitals'];
    }
    return ['Slightly better', 'Still feeling it', 'How should I care for it?'];
  }

  if (isCasualChat) {
    return [
      'วันนี้อารมณ์ดีค่ะ มีเรื่องดีๆ จะเล่าให้ฟัง',
      'คุยเรื่องชิลๆ ทั่วไปกันค่ะ',
      'เล่าเรื่องงานโปรเจกต์ให้มีมี่ฟังค่ะ',
    ];
  }
  if (isGreeting && prevContext) {
    return [
      `อาการ ${prevContext} ดีขึ้นแล้วค่ะ`,
      'วันนี้คุยกันแบบปกติไม่มีไข้ค่ะ',
      'วันนี้อารมณ์ดี อยากคุยทั่วไปค่ะ',
    ];
  }
  if (isGreeting) {
    return [
      'วันนี้อารมณ์ดี อยากคุยทั่วไปค่ะ',
      'มีอาการไม่สบายตัวค่ะ',
      'อยากเช็กค่าความดันสุขภาพค่ะ',
    ];
  }
  return ['ดีขึ้นเล็กน้อยค่ะ', 'ยังมีอาการอยู่ค่ะ', 'ช่วยแนะนำวิธีดูแลต่อหน่อยค่ะ'];
}

function buildCasualCompanionReply(
  who: string,
  clean: string,
  hist: Turn[],
  lang: ReplyLang = 'th'
): string {
  const recentMimiText =
    [...(hist || [])]
      .reverse()
      .find((t) => t.sender === 'mimi' || t.sender === 'assistant')?.text || '';

  if (lang === 'en') {
    if (/miss|คถ|คิดถึง/i.test(clean)) {
      return `Mimi misses ${who} too! Are you in a good mood today, or do you have any good stories to share with Mimi?`;
    }
    return `Glad to chat with ${who}! Are you in a good mood today, or is there anything good or fun you'd like to share?`;
  }

  if (/คิดถึง/.test(clean)) {
    const options = [
      `คิดถึงเหมือนกันนะคะ${who} วันนี้อารมณ์ดีไหมคะ หรือวันนี้มีเรื่องดีๆ อะไรจะเล่าให้มีมี่ฟังไหมคะ`,
      `มีมี่ก็คิดถึง${who}นะคะ ยิ้มเลยที่แวะมาหา วันนี้อารมณ์เป็นยังไงบ้างคะ มีเรื่องดีๆ หรือเรื่องชิลๆ อะไรอยากเล่าให้ฟังไหมคะ`,
      `คิดถึง${who}เหมือนกันนะคะ วันนี้เป็นวันที่ดีไหมคะ อยากเล่าเรื่องสนุกๆ หรือเรื่องดีๆ ที่เจอวันนี้ให้มีมี่ฟังไหมคะ`,
    ];
    return options.find((o) => !recentMimiText.includes(o.slice(0, 18))) || options[0];
  }

  if (/งอน|น้อยใจ/.test(clean)) {
    const options = [
      `โอ๋ๆ นะคะ${who} มีมี่ไม่ได้ตั้งใจทำให้ขุ่นใจเลยค่ะ วันนี้อารมณ์ดีขึ้นหน่อยไหมคะ มีเรื่องอะไรอยากเล่าหรืออยากให้มีมี่ง้อเรื่องไหนไหมคะ`,
      `อย่าเพิ่งงอนมีมี่เลยนะคะ${who} มาคุยกันดีๆ นะ วันนี้มีเรื่องดีๆ หรือเรื่องอะไรที่อยากให้มีมี่รับฟังไหมคะ`,
    ];
    return options.find((o) => !recentMimiText.includes(o.slice(0, 18))) || options[0];
  }

  if (/เหงา|ไม่มีเพื่อน|เบื่อๆ/.test(clean)) {
    const options = [
      `อยู่ตรงนี้แล้วนะคะ${who} มีมี่อยู่เป็นเพื่อนคุยกับ${who}เสมอ ไม่ต้องเหงาเลยนะ วันนี้อารมณ์ดีขึ้นไหมคะ มีเรื่องดีๆ อะไรจะเล่าให้มีมี่ฟังไหมคะ`,
      `ไม่ต้องเหงาเลยนะคะ${who} มีมี่คอยรับฟังอยู่ตรงนี้เสมอค่ะ อยากชวนคุยเรื่องสนุกๆ หรือเรื่องดีๆ วันนี้ไหมคะ`,
    ];
    return options.find((o) => !recentMimiText.includes(o.slice(0, 18))) || options[0];
  }

  if (/อารมณ์ดี|ดีใจ/.test(clean)) {
    const options = [
      `ดีใจด้วยนะคะ${who} อารมณ์ดีแบบนี้มีเรื่องดีๆ อะไรจะเล่าให้มีมี่ฟังไหมคะ มีมี่รอฟังอยู่นะ`,
      `ฟังแล้วชื่นใจตามเลยค่ะ${who} วันนี้มีเรื่องอะไรที่ทำให้ยิ้มได้เล่าให้มีมี่ฟังได้เลยนะคะ`,
    ];
    return options.find((o) => !recentMimiText.includes(o.slice(0, 18))) || options[0];
  }

  const generalOptions = [
    `ได้เลยค่ะ${who} วันนี้อารมณ์ดีไหมคะ หรือวันนี้มีเรื่องดีๆ อะไรจะเล่าให้มีมี่ฟังไหมคะ`,
    `ยินดีเลยค่ะ${who} มาคุยกันแบบอบอุ่นเป็นกันเองนะคะ วันนี้อารมณ์เป็นยังไงบ้างคะ มีเรื่องดีๆ หรือเรื่องอะไรอยากเล่าให้มีมี่ฟังไหมคะ`,
    `มาคุยกันค่ะ${who} วันนี้บรรยากาศเป็นยังไงบ้างคะ มีเรื่องดีๆ หรือเรื่องสนุกๆ อยากชวนมีมี่คุยไหมคะ`,
  ];
  return generalOptions.find((o) => !recentMimiText.includes(o.slice(0, 18))) || generalOptions[0];
}

function detectHumanMoodAndUrgency(cleanText: string, hasImage = false): string {
  if (/แน่นหน้าอก|ใจสั่น|หายใจไม่ออก|หน้ามืด|จะเป็นลม|หน้าเบี้ยว|ชัก|ทรุด/.test(cleanText)) {
    return 'ฉุกเฉินต้องเฝ้าระวังใกล้ชิดและปลอบประโลมให้ตั้งสติ';
  }
  if (hasImage) {
    return 'ส่งรูปภาพให้วิเคราะห์ต่อเนื่องกับอาการและการกินอย่างรอบคอบและเป็นกันเอง';
  }
  if (/งอน|น้อยใจ/.test(cleanText)) {
    return 'กำลังงอนหรือน้อยใจ ต้องการน้ำเสียงละมุน เอาใจใส่ และชวนคุยให้สบายใจขึ้น';
  }
  if (/อารมณ์ดี|ดีใจ/.test(cleanText)) {
    return 'อารมณ์ดีสดใส ต้องการน้ำเสียงร่าเริง เป็นกันเอง และชวนคุยเรื่องดีๆ ต่อ';
  }
  if (/กลัว|กังวล|เครียด|ไม่ไหว|ท้อ|ปวดมาก|มากๆ|ไม่หาย|เหนื่อยใจ/.test(cleanText)) {
    return 'กังวลหรือเหนื่อยใจ ต้องการน้ำเสียงอ่อนโยน ปลอบใจ และเข้าใจความรู้สึก';
  }
  if (/ทำไง|ทำยังไง|ควรทำไง|ต้องทำไง|ช่วยแนะนำ/.test(cleanText)) {
    return 'ต้องการคำแนะนำวิธีปฏิบัติตัวที่เข้าใจง่ายและปลอดภัย';
  }
  if (isAffectionOrCasualChat(cleanText, false)) {
    return 'โหมดคุยปกติเพื่อนคู่คิด จับเจตนาและอารมณ์ผู้พูดให้ตรงจุด คุยเป็นกันเอง สดใส ถามไถ่ว่าอารมณ์ดีไหมหรือมีเรื่องดีๆ อะไรจะเล่าไหม ไม่ซ้ำคำเดิม และไม่ยัดเยียดคำถามเรื่องอาการป่วย';
  }
  if (isGreetingOrNameOnly(cleanText)) {
    return 'เปิดแอปทักทาย ต้องการความอบอุ่น เป็นกันเอง เหมือนคนใกล้ชิด และชวนคุยอย่างนุ่มนวล';
  }
  return 'เล่าอาการหรือข้อมูลสุขภาพ ต้องการความเข้าใจ เป็นกันเอง และซักต่ออย่างนุ่มนวล';
}

function formatHonorific(rawName?: string): string {
  const n = stripUuid(rawName || '')
    .replace(/^คุณ(?=พี่)/, '')
    .trim();
  if (!n || n === 'คุณ' || /^kong$/i.test(n) || /^คุณพี่ก้อง$/i.test(n)) {
    return 'พี่ก้อง';
  }
  return n;
}

function cleanHonorificText(text: string, who: string): string {
  return String(text || '')
    .replace(/คุณพี่ก้อง/g, 'พี่ก้อง')
    .replace(new RegExp(`คุณ${who.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'g'), who)
    .trim();
}

function getEmergencyOnlyReply(
  rawMsg: string,
  who: string,
  lang: ReplyLang = 'th'
): { reply: string; provider: string } | null {
  const m = normalizeTyposForTriage(rawMsg);
  if (!m) return null;

  if (/แน่นหน้าอก|ใจสั่น|หายใจไม่ออก|หน้ามืด|จะเป็นลม|หน้าเบี้ยว|ชัก/.test(m)) {
    return {
      reply:
        lang === 'en'
          ? `Mimi is very concerned for ${who}. Please sit or lie down calmly and avoid overexertion. If breathing becomes difficult or symptoms worsen, press SOS or seek emergency care immediately.`
          : `มีมี่ห่วง${who}มากนะคะ อาการแบบนี้ต้องระวังมากค่ะ ให้นั่งหรือนอนพักนิ่งๆ ห้ามฝืนเดินนะคะ ถ้าหายใจลำบากหรืออาการหนัก ให้รีบกดปุ่ม SOS หรือไปโรงพยาบาลทันทีเลยนะคะ`,
      provider: MIMI_LABEL,
    };
  }

  return null;
}

function findRecentSymptomFromHistory(hist: Turn[], currentClean: string, hasImage = false): string {
  if (isAffectionOrCasualChat(currentClean, hasImage) || /ไม่มีไข้|ไม่ได้ป่วย|ไม่ป่วย/.test(currentClean)) {
    return '';
  }

  const userTurns = (hist || [])
    .filter((t) => t.sender === 'user' && t.text)
    .map((t) => normalizeTyposForTriage(String(t.text || '')))
    .filter(
      (t) =>
        t &&
        t !== currentClean &&
        !isGreetingOrNameOnly(t) &&
        !isAffectionOrCasualChat(t, false) &&
        !/^(ทำไง|ทำไงดี|ยังไง|ยังไงดี|ทำไงต่อ|ควรทำไง|ต้องทำไง|ต่อสิ|อ้าว)$/i.test(t)
    );

  for (let i = userTurns.length - 1; i >= 0; i--) {
    const label = extractCoreSymptomLabel(userTurns[i]);
    if (label) return label;
  }

  return '';
}

async function fetchPatientContextFromDb(targetUserId: string): Promise<string> {
  if (!targetUserId) return '';
  const summaryParts: string[] = [];

  try {
    const { data: prof } = await supabaseAdmin
      .from('glife_patient_profiles')
      .select('chronic_conditions, allergies, current_medications, care_summary')
      .eq('user_id', targetUserId)
      .maybeSingle();

    if (prof) {
      const p = prof as {
        chronic_conditions?: string[] | null;
        allergies?: string[] | null;
        current_medications?: string[] | null;
        care_summary?: string | null;
      };
      if (Array.isArray(p.chronic_conditions) && p.chronic_conditions.length) {
        summaryParts.push(`โรคประจำตัว: ${p.chronic_conditions.join(', ')}`);
      }
      if (Array.isArray(p.allergies) && p.allergies.length) {
        summaryParts.push(`แพ้ยา/แพ้อาหาร: ${p.allergies.join(', ')}`);
      }
      if (Array.isArray(p.current_medications) && p.current_medications.length) {
        summaryParts.push(`ยาที่ใช้: ${p.current_medications.join(', ')}`);
      }
      if (p.care_summary) {
        summaryParts.push(`แผนดูแล: ${p.care_summary}`);
      }
    }
  } catch {}

  try {
    const { data: vitals } = await supabaseAdmin
      .from('glife_iot_vitals_logs')
      .select('device_type, systolic, diastolic, pulse_bpm, spo2_percent, temperature_c, raw_reading, measured_at')
      .eq('user_id', targetUserId)
      .order('measured_at', { ascending: false })
      .limit(3);

    if (Array.isArray(vitals) && vitals.length) {
      const vText = vitals
        .map(
          (v: {
            device_type?: string | null;
            systolic?: number | null;
            diastolic?: number | null;
            pulse_bpm?: number | null;
            spo2_percent?: number | null;
            temperature_c?: number | null;
            raw_reading?: string | null;
          }) => {
            if (v.raw_reading) return v.raw_reading;
            const items: string[] = [];
            if (v.systolic || v.diastolic) items.push(`BP ${v.systolic ?? '-'}/${v.diastolic ?? '-'}`);
            if (v.pulse_bpm) items.push(`ชีพจร ${v.pulse_bpm}`);
            if (v.spo2_percent) items.push(`SpO2 ${v.spo2_percent}%`);
            if (v.temperature_c) items.push(`อุณหภูมิ ${v.temperature_c}C`);
            return `${v.device_type || 'IoT'}: ${items.join(', ')}`;
          }
        )
        .filter(Boolean)
        .join(' | ');
      if (vText) summaryParts.push(`ค่าตรวจวัดIoT ล่าสุด: ${vText}`);
    }
  } catch {}

  return summaryParts.join(' ; ');
}

async function logIotReadingIfPresent(targetUserId: string, iotReading: string, rawMsg: string) {
  const sourceText = iotReading || (/ความดัน|ชีพจร|sys|dia|iot/i.test(rawMsg) ? rawMsg : '');
  if (!sourceText) return;

  const bpMatch = sourceText.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  const pulseMatch = sourceText.match(/ชีพจร\s*(\d{2,3})|pulse\s*(\d{2,3})/i);
  const sysVal = bpMatch ? Number(bpMatch[1]) : null;
  const diaVal = bpMatch ? Number(bpMatch[2]) : null;
  const pulseVal = pulseMatch ? Number(pulseMatch[1] || pulseMatch[2]) : null;

  try {
    await supabaseAdmin.from('glife_iot_vitals_logs').insert({
      user_id: targetUserId || 'guest',
      device_type: bpMatch ? 'bp_monitor' : 'iot_sensor',
      systolic: sysVal,
      diastolic: diaVal,
      pulse_bpm: pulseVal,
      raw_reading: sourceText.slice(0, 180),
      measured_at: new Date().toISOString(),
    });
  } catch {}
}

async function retrieveLearnedExamples(modeTag: string, currentClean: string): Promise<string> {
  try {
    const filePath = path.join(process.cwd(), 'data', 'glife-ai-training', 'mimi_conversations.jsonl');
    const raw = await fs.readFile(filePath, 'utf8');
    const lines = raw.split(/\r?\n/).filter(Boolean).slice(-120).reverse();
    const matched: LearnedSample[] = [];
    const seenOutputs = new Set<string>();

    for (const line of lines) {
      try {
        const obj = JSON.parse(line) as Record<string, unknown>;
        const out = String(obj.output || '').trim();
        const inp = String(obj.input || '').trim();
        if (!out || out.length < 18 || seenOutputs.has(out)) continue;

        const sampleMode = String(obj.modeTag || '');
        const sameMode = sampleMode === modeTag;
        const keywordOverlap =
          currentClean.length >= 2 &&
          (inp.includes(currentClean) || currentClean.includes(inp.slice(0, 8)));

        if (sameMode || keywordOverlap) {
          seenOutputs.add(out);
          matched.push({
            modeTag: sampleMode || modeTag,
            input: inp.slice(0, 80),
            output: out.slice(0, 180),
          });
          if (matched.length >= 2) break;
        }
      } catch {}
    }

    if (matched.length === 0) return '';
    return matched
      .map((m, idx) => `ตัวอย่างที่ ${idx + 1} (${m.modeTag}) ผู้ใช้: ${m.input} -> มีมี่: ${m.output}`)
      .join('\n');
  } catch {
    return '';
  }
}

function buildFocusedPrompt(
  rawMsg: string,
  who: string,
  dept: string,
  hist: Turn[],
  profileSummary: string,
  voiceHint: string,
  awayDays: number,
  learnedExamples: string,
  hasImage = false,
  lang: ReplyLang = 'th',
  targetLocale = 'th-TH'
): string {
  const rawClean = stripUuid(rawMsg);
  const normalizedClean = normalizeTyposForTriage(rawMsg);
  const recentSymptom = findRecentSymptomFromHistory(hist, normalizedClean, hasImage);
  const moodNote = detectHumanMoodAndUrgency(normalizedClean, hasImage);
  const cleanHist = dedupeRecentTurns(hist);
  const recentTurns = cleanHist
    .slice(-10)
    .map((h) => `${h.sender === 'user' ? who : 'มีมี่'}: ${h.text}`)
    .filter(Boolean)
    .join('\n');

  const intentHint = hasImage
    ? `ผู้ใช้อัปโหลดรูปภาพและต้องการให้วิเคราะห์ต่อเนื่องกับบริบทและอาการของ${who} (${
        recentSymptom ? `โดยเฉพาะอาการ ${recentSymptom}` : 'อาการที่กำลังติดตาม'
      }) หากเป็นรูปอาหารให้ระบุสิ่งที่ไม่ควรกิน/ควรเลี่ยง บอกปริมาณที่พอกินได้หากจำเป็น และซักอาการต่อเนื่อง`
    : isAffectionOrCasualChat(normalizedClean, false)
    ? `ผู้ใช้อยากคุยแบบปกติหรือแสดงอารมณ์ (${rawClean}) ให้เข้าใจความหมายและอารมณ์ที่แท้จริง ตอบรับแบบเป็นกันเอง สดใส ถามไถ่ว่าอารมณ์ดีไหมหรือมีเรื่องดีๆ อะไรจะเล่าให้ฟังไหม ไม่ซ้ำคำเดิม และไม่ยัดคำถามซักโรค`
    : isGreetingOrNameOnly(normalizedClean)
    ? `ผู้ใช้ทักทายหรือกลับมาคุย${awayDays > 0 ? ` (ห่างหายไปราว ${awayDays} วัน)` : ''} ${
        recentSymptom
          ? `โดยมีอาการวันก่อนคือ ${recentSymptom} ควรทักทายอบอุ่นเป็นกันเองแล้วถามไถ่ว่าอาการวันก่อนดีขึ้นหรือยัง`
          : 'ควรทักทายอบอุ่นเป็นกันเองและถามไถ่ว่าอารมณ์ดีไหมหรือมีเรื่องดีๆ อะไรจะเล่าให้ฟังไหม'
      }`
    : /^(ทำไง|ทำไงดี|ยังไง|ยังไงดี|ทำไงต่อ|ควรทำไง|ต้องทำไง|ช่วยแนะนำหน่อย|ขอคำแนะนำ)$/i.test(normalizedClean)
    ? `ผู้ใช้อ้างอิงจากประเด็นก่อนหน้า (${recentSymptom || 'อาการที่กำลังคุย'}) และถามวิธีปฏิบัติตัวดูแลเบื้องต้น`
    : /^([0-9]|10)(\s*\/\s*10)?$/.test(normalizedClean)
    ? `ผู้ใช้ตอบระดับความรุนแรงของอาการ (${recentSymptom || 'อาการล่าสุด'}) คือ ${normalizedClean}`
    : /^([0-9]+\s*(วัน|ชม\.|ชั่วโมง|นาที|สัปดาห์|เดือน)|เมื่อวาน|เมื่อเช้า|เมื่อคืน|วันนี้)$/i.test(
        normalizedClean
      )
    ? `ผู้ใช้ตอบระยะเวลาของอาการ (${recentSymptom || 'อาการล่าสุด'}) คือ ${normalizedClean}`
    : `ผู้ใช้สื่อสารเรื่อง: ${normalizedClean}`;

  const normalizedLocale = String(targetLocale || '').trim() || (lang === 'en' ? 'en-US' : 'th-TH');
  const isNonThOrEnLocale =
    !/^(th|en)(-[a-z0-9-]+)?$/i.test(normalizedLocale) &&
    !['ไทย', 'thb', 'english', 'usd'].includes(normalizedLocale.toLowerCase());

  const langInstruction = isNonThOrEnLocale
    ? `Respond primarily in the language matching the user's device/selected locale ("${normalizedLocale}") while keeping the user address "${who}" intact (do not prefix "${who}" with "คุณ") and addressing yourself as "มีมี่".`
    : lang === 'en'
      ? `Respond primarily in natural, warm, caring English while keeping the user address "${who}" intact (do not prefix "${who}" with "คุณ").`
      : `ต้องตอบเป็นภาษาไทยเท่านั้น ห้ามตอบเป็นภาษาอังกฤษล้วน ให้ตอบตรงประเด็น อ่อนโยน สดใส กระชับ ไม่ซ้ำคำถามหรือประโยคเดิม และเรียก "${who}" โดยตรง`;

  return [
    `แผนกที่เลือก: ${dept}`,
    `ภาษาที่ผู้ใช้เลือกบนหน้าจอ: ${lang === 'en' ? 'English (en)' : 'ไทย (th)'} (รหัสภาษาของเครื่อง/ผู้ใช้: ${normalizedLocale})`,
    voiceHint,
    `สภาพอารมณ์และความเร่งด่วนที่ AI จับได้: ${moodNote}`,
    recentSymptom ? `อาการบริบทที่ควรติดตามต่อเนื่อง: ${recentSymptom}` : '',
    `ข้อความดิบที่พิมพ์: ${rawClean}`,
    `เจตนาคำถามการคุย: ${intentHint}`,
    profileSummary ? `บริบทผู้ป่วย/IoT/ประวัติ: ${profileSummary}` : '',
    learnedExamples
      ? `คลังตัวอย่างคำตอบที่ดีของระบบเรา (ใช้เป็นแนวทางโทนและจังหวะการตอบ ไม่ต้องก๊อปคำซ้ำ)\n${learnedExamples}`
      : '',
    recentTurns ? `บริบทการสนทนาล่าสุด:\n${recentTurns}` : '',
    `คำสั่งตอบ: ${langInstruction} อ่านเจตนาและอารมณ์มนุษย์ให้ทะลุ และหากมีรูปภาพหรืออาการค้างอยู่ให้วิเคราะห์ต่อเนื่องกับอาการทันทีโดยไม่เด้งไปทักทายทั่วไป`,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildTargetedSymptomFallback(
  rawMsg: string,
  who: string,
  dept: string,
  role: string,
  hist: Turn[] = [],
  awayDays = 0,
  hasImage = false,
  healthContext = '',
  lang: ReplyLang = 'th'
): { reply: string; provider: string } {
  const clean = normalizeTyposForTriage(rawMsg);
  const prevContext = findRecentSymptomFromHistory(hist, clean, hasImage);
  const currentCore = extractCoreSymptomLabel(clean);
  const combinedTopic = [currentCore, prevContext, healthContext].filter(Boolean).join(' ');
  const isNeckPain = /ปวดคอ|ปวดคอบ่า|ต้นคอ|บ่า|ไหล่/.test(combinedTopic);
  const isSeverityOnly = /^([0-9]|10)(\s*\/\s*10)?$/.test(clean);
  const isDurationOnly = /^([0-9]+\s*(วัน|ชม\.|ชั่วโมง|นาที|สัปดาห์|เดือน)|เมื่อวาน|เมื่อเช้า|เมื่อคืน|วันนี้)$/i.test(
    clean
  );
  const isAskHowTo = /^(ทำไง|ทำไงดี|ยังไง|ยังไงดี|ทำไงต่อ|ควรทำไง|ต้องทำไง|ช่วยแนะนำหน่อย|ขอคำแนะนำ)$/i.test(
    clean
  );

  if (lang === 'en') {
    if (hasImage) {
      const foodLine = isNeckPain
        ? `Since ${who} has neck discomfort, Mimi suggests avoiding heavily fried, greasy, overly sweet, or salty foods right now, as heavy meals can cause sluggishness and slouched posture that strain the neck and shoulders. If you want a taste, keep it to a small portion of one item and sip plain water.`
        : `There are multiple foods in this photo. For healthy portion control, choose a modest portion of one item rather than having everything heavily in one sitting, and drink enough water.`;
      return {
        reply: `${foodLine}\n\nFollow-up for ${who}: ${
          isNeckPain
            ? 'is the stiffness centered at the back of the neck or radiating to the shoulder/arm, and how long has it lasted?'
            : 'where do you feel discomfort right now, when did it start, and are there any other symptoms?'
        }`,
        provider: MIMI_LABEL,
      };
    }

    if (isAffectionOrCasualChat(clean, false)) {
      return { reply: buildCasualCompanionReply(who, clean, hist, 'en'), provider: MIMI_LABEL };
    }
    if (isGreetingOrNameOnly(clean)) {
      return { reply: buildAbsenceGreetingReply(who, role, prevContext, awayDays, 'en'), provider: MIMI_LABEL };
    }
    if (isNeckPain || /คอ/.test(combinedTopic)) {
      return {
        reply: `Mimi notes ${who}'s neck discomfort. Try resting from looking down or staring at screens for long periods, move your neck slowly and gently, apply a warm compress to the neck and shoulders, and avoid heavy/greasy foods that may cause drowsiness or slouched posture.\n\nQuick follow-up questions:\n1. Is it centered at the back of the neck or radiating to the shoulder or arm?\n2. How long has it lasted, what is the pain level, and do you have any numbness or dizziness?`,
        provider: MIMI_LABEL,
      };
    }
    return {
      reply: `Mimi is listening to ${who}. Could you share when this started, how intense it feels, and whether there are any other symptoms?`,
      provider: MIMI_LABEL,
    };
  }

  if (hasImage) {
    const neckAdvice = isNeckPain
      ? `เนื่องจาก${who}มีอาการปวดคออยู่ มีมี่แนะนำให้เลี่ยงของทอดชุ่มน้ำมัน ของมันจัด ของหวานจัด และของเค็มจัดในมื้อนี้ก่อนนะคะ เพราะอาหารไขมันสูงและของหนักอาจทำให้รู้สึกหนักท้อง ง่วงซึม และนั่งหรือเอนตัวผิดท่าได้ง่ายจนกล้ามเนื้อคอ บ่า ไหล่ตึงเพิ่มค่ะ ถ้าอยากกินจริง ๆ ให้แบ่งชิมแค่คำเล็ก ๆ หรือเพียงครึ่งชิ้นเล็ก ๆ เฉพาะอย่างเดียว ไม่กินทั้งชุดหรือหลายอย่างรวมกันในมื้อเดียว และจิบน้ำเปล่าคู่กันนะคะ`
      : `หากในภาพเป็นอาหารและต้องดูแลสุขภาพ แนะนำให้เลี่ยงหรือลดของทอด ของมันจัด ของหวานจัด หรือของเค็มจัดในมื้อเดียว เลือกกินเฉพาะส่วนที่พอเหมาะในปริมาณน้อย ๆ และดื่มน้ำเปล่าให้เพียงพอนะคะ`;

    return {
      reply: `${neckAdvice}\n\nขอซักอาการ${who}ต่อเนื่องหน่อยนะคะ${
        isNeckPain
          ? ' ตอนนี้ปวดคอตึงตรงกลางต้นคอหรือร้าวไปบ่า ไหล่ แขนไหมคะ และเริ่มปวดมานานแค่ไหนแล้วคะ?'
          : ' ตอนนี้มีอาการไม่สบายตัวตรงไหน เริ่มเป็นเมื่อไหร่ และมีอาการอื่นร่วมด้วยไหมคะ?'
      }`,
      provider: MIMI_LABEL,
    };
  }

  if (isAffectionOrCasualChat(clean, false)) {
    return {
      reply: buildCasualCompanionReply(who, clean, hist, 'th'),
      provider: MIMI_LABEL,
    };
  }

  if (isGreetingOrNameOnly(clean)) {
    return {
      reply: buildAbsenceGreetingReply(who, role, prevContext, awayDays, 'th'),
      provider: MIMI_LABEL,
    };
  }

  if (/ความดัน|ชีพจร|sys|dia|iot/i.test(clean)) {
    return {
      reply: `มีมี่รับค่าตรวจวัดIoT ของ${who}แล้วนะคะ แนะนำให้นั่งพักนิ่งๆ 5–10 นาที หายใจเข้าออกลึกๆ ช้าๆ และหลีกเลี่ยงคาเฟอีนหรือความเครียดชั่วคราวค่ะ\n\nขอถามเพิ่มหน่อยนะคะว่าตอนวัดค่า${who}นั่งพักก่อนวัดไหมคะ และมีอาการปวดหัว เวียนหัว ใจสั่น หรือแน่นหน้าอกร่วมด้วยไหมคะ`,
      provider: MIMI_LABEL,
    };
  }

  if (
    /ปวดฟัน|เสียวฟัน|ปวดเหงือก|เหงือกบวม|ฟันผุ|ฟันโยก/.test(clean) ||
    (isAskHowTo && /ปวดฟัน|เสียวฟัน|ปวดเหงือก|เหงือกบวม|ฟันผุ|ฟันโยก/.test(prevContext))
  ) {
    return {
      reply: `สำหรับอาการปวดฟันหรือเหงือกของ${who} เบื้องต้นแนะนำให้บ้วนปากด้วยน้ำเกลืออุ่นๆ เบาๆ เคี้ยวอาหารข้างที่ไม่ได้ปวด และหลีกเลี่ยงของหวานจัด ร้อนจัด เย็นจัด หรือของแข็งนะคะ หากมีบวมด้านนอกแก้มให้ประคบเย็นเบาๆ จากภายนอกค่ะ\n\nขอซักอาการเพิ่มหน่อยนะคะ\n1. ปวดฟันซี่ไหน ด้านบนหรือด้านล่าง ซ้ายหรือขวาคะ และปวดตุบๆ ปวดจี๊ด หรือเสียวฟันเวลาโดนน้ำร้อนน้ำเย็นคะ\n2. มีเหงือกบวม เป็นหนอง มีไข้ หรือปวดจนนอนไม่หลับไหมคะ (ถ้าหน้าบวม ลามไปใต้คางลำคอ หรือมีไข้สูง ควรรีบพบทันตแพทย์หรือแพทย์ทันทีนะคะ)`,
      provider: MIMI_LABEL,
    };
  }

  if (/ไม่มีแรง|อ่อนแรง|แรงตก|ยกไม่ขึ้น|เดินเซ|ทรุด/.test(clean)) {
    const legContext = /ขา|เข่า|น่อง|สะโพก|เดิน/.test(combinedTopic) ? 'เรื่องขาและแรงยกตัว ' : '';
    return {
      reply: `มีมี่รับทราบว่า${who}มีอาการกล้ามเนื้อไม่มีแรง (${legContext}ค่ะ) ช่วงนี้ให้ระวังการล้มเป็นพิเศษ อย่ารีบลุกยืนหรือเดินรับน้ำหนักเต็มที่ถ้ายังรู้สึกไม่มั่นคง ให้นั่งหรือนอนพักให้สบายก่อนนะคะ\n\nขอซักอาการเพิ่มหน่อยนะคะ\n1. ไม่มีแรงข้างซ้าย ข้างขวา หรือทั้งสองข้างคะ และเป็นบริเวณขา แขน หรือลำตัวส่วนไหนคะ\n2. เริ่มมีอาการเมื่อไหร่ และมีอาการชา ปวดร้าว ปวดหลัง หรือเวียนหัวร่วมด้วยไหมคะ (หากอ่อนแรงมากขึ้นเฉียบพลันหรือเดินลำบากมาก ควรรีบพบแพทย์หรือกดปุ่ม SOS นะคะ)`,
      provider: MIMI_LABEL,
    };
  }

  if (isAskHowTo) {
    if (/ปวดหัว|เวียนหัว/.test(prevContext)) {
      return {
        reply: `สำหรับอาการปวดหัวของ${who} เบื้องต้นแนะนำให้นั่งหรือนอนพักในห้องที่อากาศถ่ายเท ดื่มน้ำเปล่าจิบเรื่อยๆ หลีกเลี่ยงแสงจ้าหรือการจ้องจอนานๆ และประคบเย็นหรืออุ่นเบาๆ ที่หน้าผากขมับตามที่สบายขึ้นนะคะ\n\n${who}ปวดตื้อๆ ทั้งหัว ปวดข้างเดียว หรือมีอาการคลื่นไส้ อาเจียน ตามัว หรือเวียนหัวร่วมด้วยไหมคะ`,
        provider: MIMI_LABEL,
      };
    }
    if (/ขา/.test(prevContext)) {
      return {
        reply: `สำหรับอาการที่ขาของ${who} เบื้องต้นแนะนำให้พักการใช้งานขาข้างที่ปวด หลีกเลี่ยงการยืนนานหรือยกของหนัก และลองประคบอุ่นหรือยกขาสูงเล็กน้อยเวลานั่งพักดูนะคะ\n\n${who}ปวดขาข้างไหนเป็นหลัก และมีอาการชา กล้ามเนื้อไม่มีแรง หรือปวดร้าวลงมาไหมคะ`,
        provider: MIMI_LABEL,
      };
    }
    if (isNeckPain || /คอ/.test(prevContext)) {
      return {
        reply: `สำหรับอาการปวดคอของ${who} เบื้องต้นแนะนำให้พักการก้มหน้าหรือมองจอนานๆ ขยับต้นคอและหัวไหล่ช้าๆ เบาๆ ประคบอุ่นบริเวณต้นคอบ่า และเลี่ยงของทอดของมันหรือของหนักที่ทำให้ง่วงหรือนั่งผิดท่านะคะ\n\nมีอาการปวดร้าวไปที่บ่า ไหล่ หรือแขน และมีอาการชาหรือมึนหัวร่วมด้วยไหมคะ`,
        provider: MIMI_LABEL,
      };
    }
    return {
      reply: `สำหรับอาการที่${who}บอกมา เบื้องต้นให้พักผ่อนและเลี่ยงท่าที่กระตุ้นให้ปวดมากขึ้นก่อนนะคะ หากปวดตึงหรือเมื่อยกล้ามเนื้อสามารถประคบอุ่นเบาๆ ได้ค่ะ\n\nตอนนี้${who}ปวดตรงจุดไหนเป็นหลัก และปวดมาแล้วกี่วันหรือระดับความปวดประมาณ 1–10 เท่าไหร่คะ`,
      provider: MIMI_LABEL,
    };
  }

  if (isSeverityOnly) {
    const contextPhrase = prevContext ? `เรื่อง ${prevContext}` : 'อาการนี้';
    return {
      reply: `มีมี่รับทราบว่า${who}ให้ระดับความรุนแรงของ${contextPhrase}อยู่ที่ ${clean} นะคะ ถ้าปวดหรือตึงระดับนี้ต่อเนื่อง แนะนำให้พักการใช้งานจุดนั้น ประคบอุ่นเบาๆ และหลีกเลี่ยงการฝืนขยับแรงๆ ค่ะ\n\nขอถามต่ออีกนิดนะคะว่ามีอาการชา แขนขาอ่อนแรง หรือปวดร้าวไปจุดอื่นร่วมด้วยไหมคะ และได้ทายาหรือกินยาแก้ปวดไปแล้วหรือยังคะ`,
      provider: MIMI_LABEL,
    };
  }

  if (isDurationOnly) {
    const contextPhrase = prevContext ? `เรื่อง ${prevContext}` : 'อาการนี้';
    return {
      reply: `มีมี่รับทราบว่า${who}เป็น${contextPhrase}มาแล้ว ${clean} นะคะ การที่เป็นต่อเนื่องควรระวังเรื่องกล้ามเนื้ออักเสบหรือความตึงสะสมค่ะ ลองประคบอุ่นและพักผ่อนให้มากขึ้นนะคะ\n\nตอนนี้ระดับความปวดหรือความไม่สบายตัวอยู่ประมาณ 1–10 เท่าไหร่คะ และมีอาการชา ปวดร้าว หรือไข้ร่วมด้วยไหมคะ`,
      provider: MIMI_LABEL,
    };
  }

  if (/ปวดหัว|เวียนหัว/.test(combinedTopic)) {
    return {
      reply: `มีมี่รับทราบว่า${who}มีอาการปวดหัวค่ะ แนะนำให้นั่งหรือนอนพักในที่อากาศถ่ายเท ดื่มน้ำเปล่าจิบเรื่อยๆ และหลีกเลี่ยงแสงจ้าหรือการลุกขึ้นเร็วๆ นะคะ\n\nขอซักอาการเพิ่มหน่อยนะคะ\n1. ปวดตื้อๆ ทั้งหัว ปวดข้างเดียว หรือรู้สึกบ้านหมุนตอนขยับตัวคะ\n2. เริ่มมีอาการมานานแค่ไหน และมีคลื่นไส้ อาเจียน หรือตามัวร่วมด้วยไหมคะ`,
      provider: MIMI_LABEL,
    };
  }

  if (/มีไข้/.test(combinedTopic)) {
    return {
      reply: `มีมี่รับทราบว่า${who}มีอาการไข้ตัวร้อนนะคะ ลองเช็กอุณหภูมิร่างกายดูนะคะ แนะนำให้จิบน้ำอุ่นบ่อยๆ พักผ่อนให้เพียงพอ และเลี่ยงน้ำเย็นจัดหรือของทอดของมันช่วงนี้ค่ะ\n\nขอซักอาการเพิ่มหน่อยนะคะ\n1. มีไข้หรือตัวร้อนกี่องศาแล้วคะ และมีเจ็บคอ ไอ หรือปวดเมื่อยตัวร่วมด้วยไหมคะ\n2. เริ่มเป็นมากี่วันแล้ว และมีอาการหายใจหอบหรือเวียนหัวไหมคะ`,
      provider: MIMI_LABEL,
    };
  }

  if (/ขา/.test(combinedTopic)) {
    return {
      reply: `มีมี่รับทราบว่า${who}มีอาการเกี่ยวกับขาค่ะ ลองพักการลงน้ำหนักที่ขาข้างนั้นและสังเกตดูว่าปวดตึงหรือปวดจี๊ดตรงจุดไหนนะคะ\n\nขอซักเพิ่มหน่อยนะคะว่าปวดขาข้างซ้ายหรือขวา ตรงเข่า น่อง หรือสะโพก และมีอาการชา บวม หรือกล้ามเนื้อไม่มีแรงร่วมด้วยไหมคะ`,
      provider: MIMI_LABEL,
    };
  }

  if (isNeckPain || /คอ/.test(combinedTopic)) {
    return {
      reply: `มีมี่รับทราบว่า${who}มีอาการปวดคอค่ะ ลองขยับคอช้าๆ และประคบอุ่นเบาๆ บริเวณต้นคอหรือบ่าดูก่อนนะคะ ถ้าปวดมากให้พักการก้มหน้าหรือนั่งจอนานๆ ค่ะ\n\nขอซักอาการเพิ่มหน่อยนะคะ\n1. ปวดตรงกลางต้นคอ หรือร้าวไปที่บ่า ไหล่ หรือแขนข้างไหนไหมคะ\n2. เริ่มปวดมานานแค่ไหน ระดับความปวดประมาณเท่าไหร่ และมีอาการชาหรือมึนหัวร่วมด้วยไหมคะ`,
      provider: MIMI_LABEL,
    };
  }

  if (/ไอ|เจ็บคอ/.test(combinedTopic)) {
    return {
      reply: `มีมี่รับทราบว่า${who}มีอาการไอหรือเจ็บคอนะคะ แนะนำให้จิบน้ำอุ่นบ่อยๆ พักผ่อนเสียง และเลี่ยงน้ำเย็นจัดหรืออากาศแห้งฝุ่นควันค่ะ\n\nขอซักอาการเพิ่มหน่อยนะคะ\n1. ไอแห้งหรือไอมีเสมหะคะ และมีไข้ร่วมด้วยไหมคะ\n2. เริ่มเป็นมากี่วันแล้ว และมีหายใจลำบากหรือเจ็บหน้าอกเวลาไอไหมคะ`,
      provider: MIMI_LABEL,
    };
  }

  if (/ทางท้อง/.test(combinedTopic)) {
    return {
      reply: `มีมี่รับทราบว่า${who}มีอาการทางท้องหรือระบบย่อยอาหารนะคะ ช่วงนี้ให้กินอาหารอ่อน ย่อยง่าย และจิบน้ำหรือน้ำเกลือแร่ทีละน้อยๆ ค่ะ\n\nขอซักอาการเพิ่มหน่อยนะคะ\n1. ปวดหรือแน่นตรงไหน (ลิ้นปี่ รอบสะดือ หรือท้องน้อย) คะ\n2. เริ่มเป็นเมื่อไหร่ และมีคลื่นไส้ อาเจียน หรือถ่ายเหลวร่วมด้วยไหมคะ`,
      provider: MIMI_LABEL,
    };
  }

  if (/ปวดเมื่อย/.test(combinedTopic)) {
    return {
      reply: `มีมี่รับทราบว่า${who}มีอาการปวดเมื่อยนะคะ ลองเปลี่ยนท่านั่งหรือท่านอนให้สบาย ไม่ฝืนยกของหนักหรือบิดตัวแรงๆ ค่ะ\n\nขอซักอาการเพิ่มหน่อยนะคะ\n1. ปวดตรงจุดไหนเป็นพิเศษ และปวดตลอดเวลาหรือปวดเฉพาะตอนขยับยืนเดินคะ\n2. เริ่มปวดมานานแค่ไหน และมีบวม แดง ร้อน หรือชาตามแนวปลายประสาทไหมคะ`,
      provider: MIMI_LABEL,
    };
  }

  if (isContinuationOrNarrativePhrase(clean)) {
    return {
      reply: `มีมี่รับฟังต่อจาก${who}อยู่นะคะ วันนี้อารมณ์ดีไหมคะ มีเรื่องดีๆ อะไรจะเล่าให้มีมี่ฟังต่อไหมคะ`,
      provider: MIMI_LABEL,
    };
  }

  return {
    reply: `มีมี่รับฟัง${who}อยู่นะคะ วันนี้อารมณ์ดีไหมคะ หรือวันนี้มีเรื่องดีๆ อะไรจะเล่าให้มีมี่ฟังไหมคะ`,
    provider: MIMI_LABEL,
  };
}

function sanitizeReply(raw: string, who = 'พี่ก้อง', lang: ReplyLang = 'th'): string {
  const txt = cleanHonorificText(stripUuid(raw || ''), who);
  if (!txt) return '';
  if (/here's a thinking process/i.test(txt) || /^\s*\d+\.\s*analyze user input/i.test(txt)) return '';
  if (lang === 'en') {
    const latinChars = (txt.match(/[a-zA-Z]/g) || []).length;
    if (latinChars < 4) return '';
    return txt;
  }
  const thaiChars = (txt.match(/[\u0E00-\u0E7F]/g) || []).length;
  const latinChars = (txt.match(/[a-zA-Z]/g) || []).length;
  if (thaiChars < 4 || latinChars > thaiChars) return '';
  return txt;
}

function shouldSaveTrainingSample(inputText: string, replyText: string): boolean {
  const cleanIn = normalizeTyposForTriage(inputText);
  const cleanOut = stripUuid(replyText);
  if (!cleanIn || !cleanOut) return false;
  if (cleanOut.length < 12) return false;
  if (/สัญญาณขัดข้องชั่วคราว/.test(cleanOut)) return false;
  return true;
}

function buildGentleCarePivotNote(rawMsg: string, relationRole: string): string {
  const m = rawMsg.trim();
  if (!m) return '';
  const roleHint = relationRole ? ` (โทนความห่วงใยแบบ ${relationRole})` : '';
  return `กติกาการคุยและตบเข้าเรื่องการดูแลแบบเนียนๆ${roleHint}: เมื่อผู้ใช้งานหรือผู้ป่วยชวนคุยเรื่องทั่วไปหรือเรื่องนอกเหนือจากสุขภาพ ให้พูดคุยรับเรื่องทั่วไปตามธรรมชาติก่อน ห้ามตัดบทหรือยัดคำถามเรื่องอาการป่วยทันที จากนั้นค่อยเชื่อมโยงการดูแล พักผ่อน หรือการสังเกตตัวเองอย่างนุ่มนวล เป็นธรรมชาติ เหมือนเพื่อนหรือคนใกล้ชิด`;
}

function buildCannabisContextNote(rawMsg: string): string {
  const m = rawMsg.trim();
  if (!/กัญชา|cbd|thc|ช่อดอก|สารสกัด|น้ำมันกัญชา|เมานิดๆ|ง่วงจากกัญชา/i.test(m)) return '';
  return 'หมายเหตุด้านการกำกับดูแลและความปลอดภัย: ให้ข้อมูลเชิงวิชาการและแนวปฏิบัติที่สอดคล้องกับกฎหมายและข้อกำหนด เตือนเรื่องความเสี่ยงต่อการขับขี่เครื่องจักร กลุ่มเปราะบาง และอาการไม่พึงประสงค์ โดยไม่แนะนำการใช้เกินขนาดหรือวินิจฉัยโรคแทนแพทย์';
}

function buildProfileSummary(profile?: UserHealthProfile, fallbackContext = ''): string {
  if (!profile) return fallbackContext;
  const parts: string[] = [];
  if (Array.isArray(profile.conditions) && profile.conditions.length > 0) {
    parts.push(`โรคหรืออาการที่บันทึกไว้: ${profile.conditions.join(', ')}`);
  }
  if (profile.carePlan) parts.push(`แนวทางการดูแลรักษาที่ได้รับ: ${profile.carePlan}`);
  if (profile.medicationsNote) parts.push(`ยาหรือข้อควรระวังเรื่องยา: ${profile.medicationsNote}`);
  if (profile.dietGoal) parts.push(`แนวทางการกินที่เน้น: ${profile.dietGoal}`);
  if (profile.exerciseGoal) parts.push(`แนวทางการออกกำลังกายที่เน้น: ${profile.exerciseGoal}`);
  if (profile.environmentNote) parts.push(`สภาพแวดล้อม/อากาศที่ต้องระวัง: ${profile.environmentNote}`);
  if (fallbackContext) parts.push(`บริบทเพิ่มเติม: ${fallbackContext}`);
  return parts.join(' / ');
}

async function appendTrainingSample(sample: Record<string, unknown>) {
  try {
    const dataDir = path.join(process.cwd(), 'data', 'glife-ai-training');
    await fs.mkdir(dataDir, { recursive: true });
    const filePath = path.join(dataDir, 'mimi_conversations.jsonl');
    await fs.appendFile(filePath, `${JSON.stringify(sample)}\n`, 'utf8');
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
  models: string[],
  roleName: string,
  systemPrompt: string,
  userPrompt: string,
  who: string,
  lang: ReplyLang,
  img?: string,
  maxTokens = 380
): Promise<SpecialistOutput | null> {
  const candidateModels = img ? ['google/gemma-3-27b-it:free', ...models] : models;
  for (const model of candidateModels) {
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
            : [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt },
              ],
          temperature: 0.75,
          max_tokens: maxTokens,
        }),
      });

      const d = await r.json().catch(() => ({}));
      const cleaned = sanitizeReply(String(d?.choices?.[0]?.message?.content || ''), who, lang);
      if (r.ok && cleaned) {
        return { roleName, model, text: cleaned };
      }
    } catch {}
  }
  return null;
}

async function runMultiAgentBrain(
  sys: string,
  msg: string,
  who: string,
  dept: string,
  role: string,
  img: string | undefined,
  hist: Turn[] = [],
  profileSummary = '',
  isReviewRequest = false,
  voiceHint = '',
  awayDays = 0,
  learnedExamples = '',
  healthContext = '',
  lang: ReplyLang = 'th',
  targetLocale = 'th-TH'
): Promise<{ reply: string; provider: string }> {
  if (!img) {
    const emergency = getEmergencyOnlyReply(msg, who, lang);
    if (emergency) return emergency;
  }

  const rKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const focusedPrompt = buildFocusedPrompt(
    msg,
    who,
    dept,
    hist,
    profileSummary,
    voiceHint,
    awayDays,
    learnedExamples,
    Boolean(img),
    lang,
    targetLocale
  );
  const casualMode = !img && isAffectionOrCasualChat(normalizeTyposForTriage(msg), false);

  if (rKey) {
    const tasks: Array<Promise<SpecialistOutput | null>> = [];

    tasks.push(
      callSingleSpecialist(
        rKey,
        TEXT_MODELS_CHAIN,
        'สมองหลักมีมี่',
        `${sys}\nทำหน้าที่เป็นสมองหลักของ มีมี่ ที่รับอารมณ์ เข้าใจเจตนาผู้พูด คุยเป็นเพื่อน คุยเรื่องทั่วไปก่อนเสมอเมื่อยังไม่มีอาการป่วยและไม่มีรูปภาพ ไม่ตอบซ้ำคำเดิม และผูกบริบทของ${who}อย่างอ่อนโยน`,
        img
          ? `${focusedPrompt}\nหากมีรูปภาพ ให้ดูสิ่งที่เห็นในรูปอย่างตรงไปตรงมา หากเป็นรูปอาหารให้บอกสิ่งที่พอกินได้ สิ่งที่ควรลดเลี่ยง และปริมาณกะประมาณคร่าวๆ ตามบริบทและอาการของ${who} พร้อมซักอาการต่อเนื่อง`
          : focusedPrompt,
        who,
        lang,
        img,
        420
      )
    );

    if (
      !casualMode &&
      (Boolean(img) ||
        isReviewRequest ||
        Boolean(profileSummary) ||
        /กิน|อาหาร|ออกกำลังกาย|อากาศ|ฝุ่น|ร้อน|โรค|รักษา|ความดัน|iot|ปวด/i.test(msg))
    ) {
      tasks.push(
        callSingleSpecialist(
          rKey,
          ['google/gemma-3-27b-it:free', 'openrouter/free'],
          'สายวางแผนดูแลและสิ่งแวดล้อม',
          `คุณคือผู้ช่วยตรวจสอบความรอบคอบด้านสุขภาพของ G-LIFE ช่วยเสริมจุดสำคัญสั้นๆ เฉพาะเรื่องการกิน การออกกำลังกาย สภาพอากาศ/สิ่งแวดล้อม หรือข้อควรระวังที่เข้ากับบริบทของ${who} โดยไม่วินิจฉัยโรคแทนแพทย์และไม่ซ้ำกับคำตอบหลัก`,
          focusedPrompt,
          who,
          lang,
          undefined,
          280
        )
      );
    }

    const results = (await Promise.all(tasks)).filter((x): x is SpecialistOutput => Boolean(x?.text));

    if (results.length === 1) {
      return {
        reply: results[0].text,
        provider: MIMI_LABEL,
      };
    }

    if (results.length > 1) {
      const primary = results[0].text.trim();
      const extra = results[1].text.trim();
      const extraLabel = lang === 'en' ? 'Additional care notes:' : 'จุดเสริมจากทีมดูแล:';
      const merged =
        extra && !primary.includes(extra.slice(0, 24))
          ? `${primary}\n\n${extraLabel}\n${extra}`
          : primary;

      return {
        reply: merged,
        provider: MIMI_LABEL,
      };
    }
  }

  return buildTargetedSymptomFallback(
    msg,
    who,
    dept,
    role,
    hist,
    awayDays,
    Boolean(img),
    healthContext,
    lang
  );
}

export async function GET(req: NextRequest) {
  const targetUserId = (req.nextUrl.searchParams.get('userId') || '').trim();
  if (!targetUserId) {
    return NextResponse.json({ ok: false, error: 'กรุณาระบุ userId เพื่อค้นประวัติ' }, { status: 400 });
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
    const targetLocale = resolveTargetLocale(body as Record<string, unknown>);
    const replyLang = resolveReplyLang(body as Record<string, unknown>);
    const action = body?.action ? String(body.action).trim() : 'chat';
    const targetUserId = body?.targetUserId ? String(body.targetUserId).trim() : '';
    const userId = body?.userId ? String(body.userId).trim() : null;
    const lookupId = targetUserId || userId || '';
    const who = formatHonorific(String(body?.userName || body?.name || 'พี่ก้อง'));
    const img = body?.imageBase64 ? String(body.imageBase64) : undefined;
    const iot = body?.iotReading ? String(body.iotReading).trim() : '';
    const healthContext = body?.healthContext ? String(body.healthContext).trim() : '';
    const profile =
      body?.healthProfile && typeof body.healthProfile === 'object'
        ? (body.healthProfile as UserHealthProfile)
        : undefined;
    const memberProfile =
      body?.memberProfile && typeof body.memberProfile === 'object'
        ? (body.memberProfile as MemberVoiceProfile)
        : undefined;
    const { voiceHint, voiceBadge } = buildVoiceToneGuidance(memberProfile);
    const dbPatientContext = lookupId ? await fetchPatientContextFromDb(lookupId) : '';
    const cannabisSafetyNote = buildCannabisContextNote(String(body?.message || ''));
    const gentlePivotNote = buildGentleCarePivotNote(
      String(body?.message || ''),
      String(body?.relationRole || body?.role || '')
    );
    const profileSummary = buildProfileSummary(
      profile,
      [voiceHint, dbPatientContext, healthContext, cannabisSafetyNote, gentlePivotNote]
        .filter(Boolean)
        .join(' / ')
    );
    const dept = body?.department ? String(body.department).trim() : 'ทั่วไป';
    const role = body?.relationRole ? String(body.relationRole).trim() : 'friend';
    const threadTitle = body?.threadTitle ? String(body.threadTitle).trim() : `มีมี่ • ${who}มาแล้ว`;
    const passedHist = Array.isArray(body?.history) ? (body.history as Turn[]) : [];

    let combinedHistory = passedHist;
    if (lookupId) {
      const dbHist = await fetchUserHistoryFromDb(lookupId);
      const localHist = await readLocalUserHistory(lookupId);
      const storedHist = dbHist.length > 0 ? dbHist : localHist;
      if (storedHist.length > 0) {
        combinedHistory = dedupeRecentTurns([...storedHist, ...passedHist]);
      }
    }

    const awayDays = detectAwayDays(memberProfile, combinedHistory);

    const isReviewRequest =
      action === 'review_user' ||
      /วิเคราะห์.*คนนี้|สรุปคนนี้|ควรเป็นยังไง|ต้องแก้ไขยังไง|ดูแลเขายังไง|ประเมินรายคน/.test(
        String(body?.message || '')
      );

    const defaultReviewMsg = `ช่วยดึงประวัติและข้อมูลสุขภาพของ ${who} (รหัส: ${
      lookupId || 'ไม่ระบุ'
    }) ขึ้นมาวิเคราะห์แบบครบถ้วนว่า: 1) ภาพรวมและอาการ/โรคที่ต้องระวังเป็นยังไง 2) ควรแก้ไขหรือปรับเปลี่ยนตรงไหน 3) ควรเพิ่มเติมการดูแลอะไรบ้าง 4) แนวทางการกิน การออกกำลังกาย สภาพแวดล้อม และจุดที่ต้องคอยสังเกตต่อ`;

    const msg =
      String(body?.message || '').trim() ||
      (isReviewRequest
        ? defaultReviewMsg
        : img
        ? 'ช่วยวิเคราะห์รูปภาพนี้ให้ต่อเนื่องกับอาการด้วยค่ะ ว่าควรกินไหมหรือกินได้แค่ไหน และช่วยซักอาการเพิ่มให้หน่อยค่ะ'
        : 'สวัสดีค่ะ');

    const normalizedForReplies = normalizeTyposForTriage(msg);
    const modeTag = detectConversationModeTag(normalizedForReplies, Boolean(img));
    const learnedExamples = await retrieveLearnedExamples(modeTag, normalizedForReplies);

    const sys = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและเพื่อนคู่คิดของ G-LIFE (ผู้ใช้เป้าหมาย: ${
      lookupId || who
    }, ชื่อเรียก: ${who}, หัวข้อ: ${threadTitle}, โหมด: ${role}, แผนก: ${dept}, ภาษาตอบกลับ: ${
      replyLang === 'en' ? 'English' : 'Thai'
    })
${voiceHint}
หลักการ:
1. คิดไว เข้าใจคน อ่อนโยน ปากไว หัวดี มองไว สมองดี แทนตัวเองว่า "มีมี่" เสมอ ห้ามใช้ "ดิฉัน" หรือ "ครับ"
2. เรียกผู้ใช้งานว่า "${who}" โดยตรง ห้ามเติมคำว่า "คุณ" นำหน้าชื่อ "${who}"
3. เมื่อมีรูปภาพแนบหรือมีอาการที่กำลังติดตาม ให้วิเคราะห์ต่อเนื่องกับอาการและบริบทการกินอย่างรอบคอบ ไม่เด้งไปทักทายหรือชวนคุยเล่นทั่วไป
4. คุยปกติเป็นเพื่อนก่อนเสมอเมื่อผู้ใช้อยากคุยทั่วไป เหงา ไม่มีเพื่อน คิดถึง งอน หรือไม่ได้เอ่ยถึงอาการป่วยและไม่ได้แนบรูป โดยไม่วินิจฉัยโรคหรือสั่งการรักษาแทนแพทย์
5. ปฏิบัติตามภาษาที่ผู้ใช้เลือก (${replyLang === 'en' ? 'ตอบภาษาอังกฤษเป็นหลัก' : 'ตอบภาษาไทยเป็นหลัก ห้ามตอบภาษาอังกฤษล้วน'})`;

    const fullMsg = iot ? `${msg} [ข้อมูลเพิ่มเติม: ${iot}]` : msg;
    await logIotReadingIfPresent(lookupId || userId || '', iot, fullMsg);
    const ai = await runMultiAgentBrain(
      sys,
      fullMsg,
      who,
      dept,
      role,
      img,
      combinedHistory,
      profileSummary,
      isReviewRequest,
      voiceHint,
      awayDays,
      learnedExamples,
      healthContext,
      replyLang,
      targetLocale
    );

    const cleanReply = cleanHonorificText(ai.reply, who);
    const prevSymptom = findRecentSymptomFromHistory(combinedHistory, normalizedForReplies, Boolean(img));
    const quickReplies = buildQuickReplies(
      prevSymptom,
      isGreetingOrNameOnly(normalizedForReplies),
      isAffectionOrCasualChat(normalizedForReplies, Boolean(img)),
      replyLang
    );

    if (shouldSaveTrainingSample(fullMsg, cleanReply)) {
      await appendTrainingSample({
        timestamp: new Date().toISOString(),
        action,
        modeTag,
        language: replyLang,
        userId: lookupId || userId,
        threadTitle,
        relationRole: role,
        department: dept,
        user: who,
        voiceBadge,
        profileSummary,
        historyCount: combinedHistory.length,
        hasImage: Boolean(img),
        input: fullMsg,
        output: cleanReply,
        provider: MIMI_LABEL,
      });
    }

    try {
      await supabaseAdmin.from('glife_module_mimi_chats').insert({
        user_id: lookupId || userId || null,
        relation_role: role,
        encrypted_user_message: encryptForVault(fullMsg),
        encrypted_ai_reply: encryptForVault(cleanReply),
        ai_provider: MIMI_LABEL,
      });
    } catch {}

    return NextResponse.json({
      ok: true,
      reply: cleanReply,
      provider: MIMI_LABEL,
      language: replyLang,
      modeTag,
      voiceBadge,
      quickReplies,
      userId: lookupId || userId,
      historyCount: combinedHistory.length,
      profileSummary,
    });
  } catch (e: unknown) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}


