'use client';
import {
  GLIFE_MULTI_CONTINENT_NODES,
  glifeEncryptForDb,
} from '../core/GlifeGraphicTemplate';
import { analyzeProactiveSymptom, ProactiveFollowUp } from './MimiProactiveEngine';
import { MimiCapturedMedia } from './MimiMediaAttachmentModule';
import { MimiHybridMessage } from './MimiChatStreamModule';

export type BrainSourceId =
  | 'auto'
  | 'local_learner'
  | 'sovereign'
  | 'gemini'
  | 'groq'
  | 'openrouter'
  | 'deepseek'
  | 'openai';

export interface MimiLearnedKnowledge {
  id: string;
  topic: string;
  learnedReply: string;
  learnedFrom: string;
  useCount: number;
  cipherRecord: string;
}

export interface MimiDbAndLogEntry {
  logId: string;
  timestampIso: string;
  eventType:
    | 'CHAT_TURN'
    | 'SCREEN_SWITCH'
    | 'VULNERABLE_MODE'
    | 'SIGN_LANGUAGE_ACTION'
    | 'SPEAKER_PLAYBACK'
    | 'PROACTIVE_NUDGE';
  userId: string;
  userName: string;
  relationRole: string;
  detailSummary: string;
  gpsSixContinents: string[];
  encryptedDbPayload: string;
}

const CASUAL_SHORT_WORDS = new Set([
  'คับ', 'ครับ', 'ค่ะ', 'คะ', 'จ้า', 'จ๊ะ', 'อ๋อ', 'เออ', 'อืม', 'ใช่', 'โอเค', 'ok', 'เค', 'ดี', 'ฮะ',
]);

const RELATION_TH_MAP: Record<'friend' | 'sibling' | 'lover' | 'parent', string> = {
  friend: 'เพื่อนซี้',
  sibling: 'พี่น้อง',
  lover: 'คนรัก',
  parent: 'ครอบครัว',
};

export function buildGpsSixContinentsSnapshot(): string[] {
  return GLIFE_MULTI_CONTINENT_NODES.map(
    (n, idx) => `NODE-${idx + 1}:${n.continent}:${n.regionLabel}(${n.lat},${n.lng})`
  );
}

export function createDbAndLogEntry(params: {
  eventType: MimiDbAndLogEntry['eventType'];
  userId: string;
  userName: string;
  relationRole: string;
  detailSummary: string;
  channel?: string;
}): MimiDbAndLogEntry {
  const timestampIso = new Date().toISOString();
  const gpsSixContinents = buildGpsSixContinentsSnapshot();
  const rawRecord = JSON.stringify({
    eventType: params.eventType,
    userId: params.userId,
    userName: params.userName,
    relationRole: params.relationRole,
    detailSummary: params.detailSummary,
    gpsSixContinents,
    timestampIso,
  });

  const enc = glifeEncryptForDb(rawRecord, {
    channel: params.channel || 'MIMI-DB-LOG-VAULT',
    guardToken: 'DORA-GUARD-000.5',
  });

  return {
    logId: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestampIso,
    eventType: params.eventType,
    userId: params.userId,
    userName: params.userName,
    relationRole: params.relationRole,
    detailSummary: params.detailSummary,
    gpsSixContinents,
    encryptedDbPayload: enc.cipher,
  };
}

export function hasHealthSymptomKeyword(text: string): boolean {
  const q = text.trim().toLowerCase();
  return (
    q.includes('ปวด') ||
    q.includes('เจ็บ') ||
    q.includes('เวียน') ||
    q.includes('มึน') ||
    q.includes('ไข้') ||
    q.includes('ตัวร้อน') ||
    q.includes('แน่นหน้าอก') ||
    q.includes('หายใจ') ||
    q.includes('เพลีย') ||
    q.includes('เหนื่อย') ||
    q.includes('นอนไม่หลับ') ||
    q.includes('ไอ') ||
    q.includes('เจ็บคอ')
  );
}

export function buildSeedMemoryBank(): MimiLearnedKnowledge[] {
  const seedItems = [
    {
      topic: 'ปวดหัว เวียนศีรษะ เพลีย',
      reply:
        'ถ้าปวดหัวหรือเพลีย ลองนั่งพักหายใจสบาย ๆ ดื่มน้ำสักแก้วก่อนนะ ตอนนี้ปวดขมับ หน้าผาก หรือมึนหัวเวลาเปลี่ยนท่าไหมคะ?',
    },
    {
      topic: 'พักผ่อน ดูแลตัวเอง',
      reply:
        'วันนี้ถ้าเหนื่อยก็พักสายตา ลดความเครียดลงนิดหนึ่งนะ ค่อย ๆ ทำไปทีละอย่าง มีมี่อยู่ตรงนี้คอยรับฟังเสมอค่ะ',
    },
  ];

  return seedItems.map((item, idx) => {
    const enc = glifeEncryptForDb(
      JSON.stringify({ topic: item.topic, reply: item.reply }),
      { channel: 'MIMI-LOCAL-MEMORY-DB', guardToken: 'DORA-GUARD-000.5' }
    );
    return {
      id: `MEM-SEED-0${idx + 1}`,
      topic: item.topic,
      learnedReply: item.reply,
      learnedFrom: 'local_learner',
      useCount: 1,
      cipherRecord: enc.cipher,
    };
  });
}

export function findLocalKnowledgeMatch(
  q: string,
  memoryBank: MimiLearnedKnowledge[]
): MimiLearnedKnowledge | undefined {
  const lower = q.toLowerCase();
  return memoryBank.find((m) =>
    m.topic
      .split(/[\s,หรือ/]+/)
      .filter((kw) => kw.trim().length >= 2)
      .some((kw) => lower.includes(kw.toLowerCase()))
  );
}

export function buildLocalFallbackReply(params: {
  rawQuestion: string;
  lastMimiPlain: string;
  hasImage: boolean;
  mediaLabel?: string;
  userName: string;
  matchedLocal?: MimiLearnedKnowledge;
}): string {
  const { rawQuestion, lastMimiPlain, hasImage, mediaLabel, userName, matchedLocal } = params;
  if (hasImage) {
    return `มีมี่เห็นรูป "${mediaLabel || 'ภาพที่ส่งมา'}" แล้วนะคะ ${userName} ตอนนี้รู้สึกยังไงบ้าง มีอาการปวด ตึง เวียนหัว หรือเหนื่อยร่วมด้วยไหมคะ?`;
  }
  const trimmed = rawQuestion.trim();
  if (CASUAL_SHORT_WORDS.has(trimmed.toLowerCase()) || trimmed.length <= 2) {
    const askedBefore = lastMimiPlain.includes('ไหม') || lastMimiPlain.includes('?');
    return askedBefore
      ? `งั้นเล่าต่อได้เลยค่ะ ${userName} มีมี่ฟังอยู่นะ`
      : `คุยต่อได้เลยนะ ${userName} มีอะไรอยากเล่าไหมคะ?`;
  }
  if (matchedLocal) return matchedLocal.learnedReply;
  return `รับเรื่อง "${trimmed}" ไว้แล้วค่ะ ${userName} เล่าต่อได้เลยนะ`;
}

export async function dispatchMimiChatTurn(params: {
  cleanText: string;
  extraContextNote?: string;
  attached: MimiCapturedMedia | null;
  lastMimiPlain: string;
  memoryBank: MimiLearnedKnowledge[];
  userId: string;
  userName: string;
  selectedBrain: BrainSourceId | string;
  relationRole: 'friend' | 'sibling' | 'lover' | 'parent';
  userGender: 'male' | 'female';
  vulnerableMode?: boolean;
}): Promise<{
  userMessage: MimiHybridMessage;
  aiMessage: MimiHybridMessage;
  followUp: ProactiveFollowUp | null;
  statusNote: string;
  plainReply: string;
  newMemoryItem?: MimiLearnedKnowledge;
  usedMemoryId?: string;
  logEntry: MimiDbAndLogEntry;
}> {
  const {
    cleanText,
    extraContextNote = '',
    attached,
    lastMimiPlain,
    memoryBank,
    userId,
    userName,
    selectedBrain,
    relationRole,
    userGender,
    vulnerableMode = false,
  } = params;

  const nowTime = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  const hasImageData = Boolean(attached?.previewUrl && attached.previewUrl.startsWith('data:image/'));
  const relLabel = RELATION_TH_MAP[relationRole] || 'เพื่อนซี้';

  const combinedMessage = [
    `[เรียกผู้ใช้งานว่า: ${userName} | บทบาท: ${relLabel}${vulnerableMode ? ' | โหมดกลุ่มเปราะบาง: เปิด' : ''}]`,
    cleanText,
    attached ? `[แนบรูป/ไฟล์: ${attached.label}]` : '',
    extraContextNote ? `[สัญญาณเสียง/หายใจ: ${extraContextNote}]` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const userEnc = glifeEncryptForDb(cleanText, {
    channel: 'MIMI-CHAT-USER-DB',
    guardToken: 'DORA-GUARD-000.5',
  });

  const userMessage: MimiHybridMessage = {
    id: `USR-${Date.now()}`,
    sender: 'user',
    sourceUsed: selectedBrain,
    timeStr: nowTime,
    learnedBadge: 'ลง DB & Log แล้ว',
    mediaPreviewUrl: attached?.previewUrl,
    mediaLabel: attached?.label,
    cipherText: userEnc.cipher,
  };

  const followUp = hasHealthSymptomKeyword(combinedMessage)
    ? analyzeProactiveSymptom(combinedMessage, userName)
    : null;

  const matchedLocal = findLocalKnowledgeMatch(cleanText, memoryBank);
  const geoSourcesPayload = GLIFE_MULTI_CONTINENT_NODES.map((n, idx) => ({
    ok: true,
    lat: n.lat,
    lng: n.lng,
    city: n.regionLabel,
    country: n.continent,
    accuracy: `NODE-${idx + 1}`,
  }));

  let finalReply = '';
  let finalProvider = selectedBrain;
  let finalBadge = 'สมอง AI • ลง DB & Log แล้ว';
  let newMemoryItem: MimiLearnedKnowledge | undefined;
  let usedMemoryId: string | undefined;

  try {
    const res = await fetch('/api/mimi/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: combinedMessage,
        imageBase64: hasImageData ? attached?.previewUrl : undefined,
        mediaLabel: attached?.label,
        relationRole,
        userGender,
        mimiGender: 'female',
        actorRef: `${userName} (${userId})`,
        preferredProvider: selectedBrain === 'local_learner' ? 'auto' : selectedBrain,
        geoSources: geoSourcesPayload,
      }),
    });

    const data = await res.json().catch(() => ({}));
    const rawApiReply = res.ok && data?.reply ? String(data.reply) : '';
    const looksLikeBlindImageReply =
      hasImageData &&
      (rawApiReply.includes('รูปจะยังไม่ขึ้น') ||
        rawApiReply.includes('ไม่เห็นรูป') ||
        rawApiReply.includes('ยังไม่ได้รับรูป'));

    if (rawApiReply && !looksLikeBlindImageReply) {
      finalReply = rawApiReply;
      finalProvider = String(data.provider || selectedBrain);
      finalBadge = `${finalProvider} • จำในเครื่อง & Log แล้ว`;

      const isShort = CASUAL_SHORT_WORDS.has(cleanText.toLowerCase()) || cleanText.length <= 2;
      if (!isShort && !matchedLocal) {
        const encMem = glifeEncryptForDb(
          JSON.stringify({ topic: cleanText.slice(0, 40), reply: finalReply }),
          { channel: 'MIMI-AUTO-LEARN-DB', guardToken: 'DORA-GUARD-000.5' }
        );
        newMemoryItem = {
          id: `MEM-${Date.now()}`,
          topic: cleanText.slice(0, 40),
          learnedReply: finalReply,
          learnedFrom: finalProvider,
          useCount: 1,
          cipherRecord: encMem.cipher,
        };
      } else if (matchedLocal) {
        usedMemoryId = matchedLocal.id;
      }
    } else {
      finalReply = buildLocalFallbackReply({
        rawQuestion: cleanText,
        lastMimiPlain,
        hasImage: hasImageData,
        mediaLabel: attached?.label,
        userName,
        matchedLocal,
      });
      finalProvider = hasImageData ? 'mimi_vision_assist' : 'local_learner';
      finalBadge = hasImageData ? 'รับรู้รูปภาพ & Log แล้ว' : 'ความจำในเครื่อง & Log';
      if (matchedLocal) usedMemoryId = matchedLocal.id;
    }
  } catch {
    finalReply = buildLocalFallbackReply({
      rawQuestion: cleanText,
      lastMimiPlain,
      hasImage: hasImageData,
      mediaLabel: attached?.label,
      userName,
      matchedLocal,
    });
    finalProvider = 'local_learner';
    finalBadge = 'ความจำในเครื่อง & Log';
    if (matchedLocal) usedMemoryId = matchedLocal.id;
  }

  const aiEnc = glifeEncryptForDb(finalReply, {
    channel: 'MIMI-CHAT-AI-DB',
    guardToken: 'DORA-GUARD-000.5',
  });

  const aiMessage: MimiHybridMessage = {
    id: `AI-${Date.now() + 1}`,
    sender: 'mimi',
    sourceUsed: finalProvider,
    timeStr: nowTime,
    learnedBadge: finalBadge,
    cipherText: aiEnc.cipher,
  };

  const logEntry = createDbAndLogEntry({
    eventType: 'CHAT_TURN',
    userId,
    userName,
    relationRole: relLabel,
    detailSummary: `Q="${cleanText.slice(0, 60)}" -> A="${finalReply.slice(0, 80)}" [${finalProvider}]`,
    channel: 'MIMI-CHAT-DB-LOG',
  });

  return {
    userMessage,
    aiMessage,
    followUp,
    statusNote: finalBadge,
    plainReply: finalReply,
    newMemoryItem,
    usedMemoryId,
    logEntry,
  };
}
