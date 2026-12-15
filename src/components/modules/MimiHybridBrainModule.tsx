'use client';
import React, { useEffect, useState } from 'react';
import GlifeGraphicTemplate, {
  glifeDecryptFromDb,
  glifeEncryptForDb,
} from '../core/GlifeGraphicTemplate';
import { buildNudgeMessage, ProactiveFollowUp } from './MimiProactiveEngine';
import { MimiCapturedMedia } from './MimiMediaAttachmentModule';
import MimiChatStreamModule, { MimiHybridMessage } from './MimiChatStreamModule';
import MimiDrawerPanelsModule from './MimiDrawerPanelsModule';
import { SignLanguageCard } from './MimiVulnerableCareModule';
import {
  BrainSourceId,
  buildSeedMemoryBank,
  createDbAndLogEntry,
  dispatchMimiChatTurn,
  MimiDbAndLogEntry,
  MimiLearnedKnowledge,
} from './MimiChatEngine';

interface Props {
  userId?: string;
  staffId?: string;
  userName?: string;
  onBackToSettings?: () => void;
}

const BRAIN_OPTIONS: Array<{ id: BrainSourceId; label: string }> = [
  { id: 'auto', label: 'มีมี่เรียนรู้ในเครื่อง + ควบคู่ทุกค่าย (อัตโนมัติ)' },
  { id: 'local_learner', label: 'มีมี่ในเครื่อง (ความจำในเครื่อง + เรียนรู้เพิ่ม)' },
  { id: 'sovereign', label: 'G-LIFE Sovereign AI' },
  { id: 'gemini', label: 'Google Gemini' },
  { id: 'groq', label: 'Groq' },
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'deepseek', label: 'DeepSeek' },
  { id: 'openai', label: 'OpenAI' },
];

const DEPARTMENT_LABEL_MAP: Record<ProactiveFollowUp['department'], string> = {
  emergency: 'ฉุกเฉิน / เฝ้าระวังเร่งด่วน',
  cardio_respiratory: 'หัวใจและระบบหายใจ',
  neuro_head: 'ระบบประสาท / ศีรษะ',
  infectious_ent: 'ไข้ / ทางเดินหายใจ / หู คอ จมูก',
  gi_abdomen: 'ทางเดินอาหาร',
  msk_caregiver: 'กล้ามเนื้อ กระดูก ข้อ / ผู้ดูแล',
  skin_wound: 'ผิวหนัง / แผล / ภาพถ่าย',
  vitals_meds_herbs: 'สัญญาณชีพ / ยา / สมุนไพร',
  nutrition_lifestyle: 'โภชนาการ / การนอน / ความรู้สึก',
};

export default function MimiHybridBrainModule({
  userId = 'USR-001',
  staffId = 'STAFF-001',
  userName = 'พี่ก้อง',
  onBackToSettings,
}: Props) {
  const [selectedBrain, setSelectedBrain] = useState<BrainSourceId>('auto');
  const [relationRole, setRelationRole] = useState<'friend' | 'sibling' | 'lover' | 'parent'>('friend');
  const [userGender, setUserGender] = useState<'male' | 'female'>('male');
  const [speakerLoudEnabled, setSpeakerLoudEnabled] = useState<boolean>(true);
  const [vulnerableMode, setVulnerableMode] = useState<boolean>(false);
  const [screenSwitchAlert, setScreenSwitchAlert] = useState<string>('');
  const [autoNudgeEnabled, setAutoNudgeEnabled] = useState<boolean>(false);
  const [showMoreControls, setShowMoreControls] = useState<boolean>(false);
  const [nudgeCount, setNudgeCount] = useState<number>(0);
  const [activeFollowUp, setActiveFollowUp] = useState<ProactiveFollowUp | null>(null);
  const [pendingMedia, setPendingMedia] = useState<MimiCapturedMedia | null>(null);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [promptInput, setPromptInput] = useState<string>('');
  const [teachTopic, setTeachTopic] = useState<string>('');
  const [teachAnswer, setTeachAnswer] = useState<string>('');
  const [statusNote, setStatusNote] = useState<string>('พร้อมคุย & บันทึก Log');
  const [localMemoryBank, setLocalMemoryBank] = useState<MimiLearnedKnowledge[]>(() =>
    buildSeedMemoryBank()
  );
  const [dbAndLogTrail, setDbAndLogTrail] = useState<MimiDbAndLogEntry[]>(() => [
    createDbAndLogEntry({
      eventType: 'CHAT_TURN',
      userId,
      userName,
      relationRole,
      detailSummary: 'เริ่มต้นโมดูลมีมี่ & เปิดระบบบันทึก DB + Log File',
      channel: 'MIMI-BOOT-LOG',
    }),
  ]);

  const [chatHistory, setChatHistory] = useState<MimiHybridMessage[]>(() => {
    const hello = `สวัสดีค่ะ ${userName} มีมี่พร้อมดูแลทั้งเสียงพูด ลำโพง ภาษามือกลุ่มเปราะบาง เตือนเวลาเปลี่ยนหน้าจอ และเก็บ Log ทุกครั้งเลยนะคะ`;
    const enc = glifeEncryptForDb(hello, { channel: 'MIMI-HYBRID-INIT', guardToken: 'DORA-GUARD-000.5' });
    return [
      {
        id: 'INIT-HYBRID-01',
        sender: 'mimi',
        sourceUsed: 'auto',
        timeStr: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
        learnedBadge: 'พร้อมใช้งาน • DB & Log',
        cipherText: enc.cipher,
      },
    ];
  });

  const appendDbAndLog = (entry: MimiDbAndLogEntry) => {
    setDbAndLogTrail((prev) => [entry, ...prev]);
    try {
      if (typeof window !== 'undefined') {
        const existing = JSON.parse(localStorage.getItem('glife_mimi_db_logs_v1') || '[]') as MimiDbAndLogEntry[];
        const next = [entry, ...existing].slice(0, 200);
        localStorage.setItem('glife_mimi_db_logs_v1', JSON.stringify(next));
      }
    } catch {
      // กันเออเร่อ storage
    }
  };

  const speakMessageNow = (text: string, forceSpeak = false) => {
    if (!forceSpeak && !speakerLoudEnabled && !vulnerableMode) return;
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'th-TH';
        utter.rate = vulnerableMode ? 0.92 : 1.0;
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // กันเออเร่อเสียง
    }
  };

  const handleSpeakLatestReply = () => {
    const lastMimi = [...chatHistory].reverse().find((m) => m.sender === 'mimi');
    const plain = lastMimi ? glifeDecryptFromDb(lastMimi.cipherText) : `สวัสดีค่ะ ${userName}`;
    speakMessageNow(plain, true);
    setStatusNote('ลำโพงอ่านข้อความล่าสุดแล้ว');
    appendDbAndLog(
      createDbAndLogEntry({
        eventType: 'SPEAKER_PLAYBACK',
        userId,
        userName,
        relationRole,
        detailSummary: `อ่านลำโพง: "${plain.slice(0, 70)}"`,
      })
    );
  };

  // ข้อความดึงกลับเข้ามาใช้ระบบ G-LIFE เวลาเปลี่ยนหน้าจอ / สลับไปแอปหรือแท็บอื่น
  useEffect(() => {
    const handleVisibilityOrBlur = () => {
      const hiddenNow = typeof document !== 'undefined' && document.hidden;
      const alertText = hiddenNow
        ? `มีมี่รออยู่ตรงนี้นะคะ ${userName} ออกไปดูหน้าอื่นหรือแอปอื่นแล้วอย่าลืมกลับมาคุยกับมีมี่ใน G-LIFE ต่อนะ เดี๋ยวมีมี่คอยดูแลสุขภาพและจำเรื่องสำคัญไว้ให้ตลอดเลยค่ะ`
        : `กลับมาหา ${userName} แล้วค่ะ! ดีใจที่กลับมาใช้ G-LIFE ต่อกับมีมี่นะ เมื่อกี้ออกไปดูแอปหรือหน้าอื่นมา มีเรื่องไหนอยากให้มีมี่ช่วยดูแลต่อไหมคะ?`;

      setScreenSwitchAlert(alertText);
      const enc = glifeEncryptForDb(alertText, {
        channel: 'MIMI-SCREEN-SWITCH-DB',
        guardToken: 'DORA-GUARD-000.5',
      });
      setChatHistory((prev) => [
        ...prev,
        {
          id: `SCR-${Date.now()}`,
          sender: 'mimi',
          sourceUsed: 'screen_switch_retention',
          timeStr: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
          learnedBadge: 'ดึงกลับใช้ระบบ • DB & Log',
          cipherText: enc.cipher,
        },
      ]);
      appendDbAndLog(
        createDbAndLogEntry({
          eventType: 'SCREEN_SWITCH',
          userId,
          userName,
          relationRole,
          detailSummary: hiddenNow
            ? 'เปลี่ยนออกนอกหน้าจอ/แอป -> ส่งข้อความดึงกลับ G-LIFE'
            : 'กลับมาที่หน้า G-LIFE -> ทักทายดึงกลับใช้งานต่อ',
        })
      );
      if (!hiddenNow) {
        speakMessageNow(alertText);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrBlur);
    return () => document.removeEventListener('visibilitychange', handleVisibilityOrBlur);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, userName, relationRole, vulnerableMode, speakerLoudEnabled]);

  const triggerNudge = (reasonNote = 'สะกิดชวนคุย') => {
    const msg = buildNudgeMessage(userName, nudgeCount);
    setNudgeCount((c) => c + 1);
    const enc = glifeEncryptForDb(msg, { channel: 'MIMI-PROACTIVE-NUDGE', guardToken: 'DORA-GUARD-000.5' });
    setChatHistory((prev) => [
      ...prev,
      {
        id: `NUDGE-${Date.now()}`,
        sender: 'mimi',
        sourceUsed: 'proactive_nudge',
        timeStr: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
        learnedBadge: `${reasonNote} • DB & Log`,
        cipherText: enc.cipher,
      },
    ]);
    setStatusNote(reasonNote);
    appendDbAndLog(
      createDbAndLogEntry({
        eventType: 'PROACTIVE_NUDGE',
        userId,
        userName,
        relationRole,
        detailSummary: `${reasonNote}: "${msg}"`,
      })
    );
    speakMessageNow(msg);
  };

  useEffect(() => {
    if (!autoNudgeEnabled) return;
    const timer = setInterval(() => {
      if (!isSending && chatHistory.length > 0 && chatHistory.length <= 9) {
        triggerNudge('สะกิดชวนคุยเมื่อเงียบไป');
      }
    }, 60000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoNudgeEnabled, isSending, chatHistory.length]);

  const handleSendChat = async (textToSend: string, extraContextNote = '') => {
    const attached = pendingMedia;
    const clean =
      textToSend.trim() || (attached ? `ช่วยดูรูป "${attached.label}" ให้หน่อยค่ะ` : '');
    if (!clean || isSending) return;

    setIsSending(true);
    const lastMimiMsg = [...chatHistory].reverse().find((m) => m.sender === 'mimi');
    const lastMimiPlain = lastMimiMsg ? glifeDecryptFromDb(lastMimiMsg.cipherText) : '';
    setPromptInput('');
    setPendingMedia(null);

    const turn = await dispatchMimiChatTurn({
      cleanText: clean,
      extraContextNote,
      attached,
      lastMimiPlain,
      memoryBank: localMemoryBank,
      userId,
      userName,
      selectedBrain,
      relationRole,
      userGender,
      vulnerableMode,
    });

    setChatHistory((prev) => [...prev, turn.userMessage, turn.aiMessage]);
    setActiveFollowUp(turn.followUp);
    setStatusNote(turn.statusNote);
    appendDbAndLog(turn.logEntry);

    if (turn.newMemoryItem) {
      setLocalMemoryBank((prev) => [turn.newMemoryItem!, ...prev]);
    } else if (turn.usedMemoryId) {
      setLocalMemoryBank((prev) =>
        prev.map((m) => (m.id === turn.usedMemoryId ? { ...m, useCount: m.useCount + 1 } : m))
      );
    }

    speakMessageNow(turn.plainReply);
    setIsSending(false);
  };

  const handleSendSignAction = (card: SignLanguageCard) => {
    appendDbAndLog(
      createDbAndLogEntry({
        eventType: 'SIGN_LANGUAGE_ACTION',
        userId,
        userName,
        relationRole,
        detailSummary: `ภาษามือ [${card.signTitle}] -> "${card.spokenPhrase}"`,
      })
    );
    speakMessageNow(card.spokenPhrase, true);
    void handleSendChat(`[ภาษามือ: ${card.signTitle}] ${card.spokenPhrase}`);
  };

  const handleToggleVulnerable = () => {
    const nextVal = !vulnerableMode;
    setVulnerableMode(nextVal);
    if (nextVal) setSpeakerLoudEnabled(true);
    appendDbAndLog(
      createDbAndLogEntry({
        eventType: 'VULNERABLE_MODE',
        userId,
        userName,
        relationRole,
        detailSummary: nextVal ? 'เปิดโหมดกลุ่มเปราะบาง (ลำโพงชัด + ภาษามือ)' : 'ปิดโหมดกลุ่มเปราะบาง',
      })
    );
  };

  const handleTeachMimiDirectly = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teachTopic.trim() || !teachAnswer.trim()) {
      setStatusNote('กรอกหัวข้อและคำตอบก่อนนะคะ');
      return;
    }
    const enc = glifeEncryptForDb(
      JSON.stringify({ topic: teachTopic.trim(), reply: teachAnswer.trim() }),
      { channel: 'MIMI-DIRECT-TEACH-DB', guardToken: 'DORA-GUARD-000.5' }
    );
    setLocalMemoryBank((prev) => [
      {
        id: `MEM-TEACH-${Date.now()}`,
        topic: teachTopic.trim(),
        learnedReply: teachAnswer.trim(),
        learnedFrom: 'local_learner',
        useCount: 1,
        cipherRecord: enc.cipher,
      },
      ...prev,
    ]);
    appendDbAndLog(
      createDbAndLogEntry({
        eventType: 'CHAT_TURN',
        userId,
        userName,
        relationRole,
        detailSummary: `สอนจำในเครื่อง: "${teachTopic.trim()}"`,
      })
    );
    setStatusNote(`จำ "${teachTopic.trim()}" & บันทึก Log แล้ว`);
    setTeachTopic('');
    setTeachAnswer('');
  };

  const handleDownloadLogFile = () => {
    try {
      const jsonlLines = dbAndLogTrail.map((item) => JSON.stringify(item)).join('\n');
      const blob = new Blob([jsonlLines], { type: 'application/x-ndjson;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `glife-mimi-log-${new Date().toISOString().slice(0, 10)}.jsonl`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusNote(`ส่งออก Log File (${dbAndLogTrail.length} รายการ) แล้ว`);
    } catch {
      setStatusNote('ไม่สามารถดาวน์โหลด Log File ได้ในขณะนี้');
    }
  };

  return (
    <GlifeGraphicTemplate
      compactHeader
      meta={{
        moduleId: 'MOD-MIMI-HYBRID-200',
        moduleName: 'G-LIFE • มีมี่ (กลุ่มเปราะบาง • ลำโพง • ภาษามือ • DB & Log)',
        userId,
        staffId,
        areaScope: 'GLOBAL -> 6-CONTINENTS -> DB + LOG-FILE',
        approvalStatus: statusNote,
        cartoonGuardToken: 'DORA-GUARD-000.5',
      }}
      topRightSlot={
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => triggerNudge('สะกิดชวนคุย')}
            className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#06C755] hover:bg-[#05b34c] text-white transition"
          >
            สะกิดชวนคุย
          </button>
          <button
            type="button"
            onClick={handleDownloadLogFile}
            className="px-3 py-1.5 rounded-full text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition"
          >
            Log ({dbAndLogTrail.length})
          </button>
          <button
            type="button"
            onClick={() => setShowMoreControls((v) => !v)}
            className="px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 transition"
          >
            {showMoreControls ? 'ซ่อน' : 'ตัวเลือก'}
          </button>
          {onBackToSettings && (
            <button
              type="button"
              onClick={() => {
                appendDbAndLog(
                  createDbAndLogEntry({
                    eventType: 'SCREEN_SWITCH',
                    userId,
                    userName,
                    relationRole,
                    detailSummary: 'เปลี่ยนหน้าจอไปหน้าเมนูหน้าบ้านทั้งหมด',
                  })
                );
                onBackToSettings();
              }}
              className="px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 transition"
            >
              ตั้งค่า
            </button>
          )}
        </div>
      }
      footerSlot={`เก็บ DB & Log ทุกครั้ง (${dbAndLogTrail.length} รายการ) • 6 ทวีป`}
    >
      <div className="bg-white text-[#111111] p-4 sm:p-5 space-y-3">
        {/* แบนเนอร์ดึงกลับเข้ามาใช้ระบบ G-LIFE เวลาเปลี่ยนหน้าจอ */}
        {screenSwitchAlert && (
          <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-950">
            <span className="font-bold leading-relaxed">{screenSwitchAlert}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setScreenSwitchAlert('');
                  void handleSendChat(`กลับมาใช้ G-LIFE ต่อกับมีมี่แล้วค่ะ ${userName}`);
                }}
                className="px-3 py-1 rounded-full bg-[#06C755] text-white font-bold"
              >
                คุยต่อใน G-LIFE
              </button>
              <button
                type="button"
                onClick={() => setScreenSwitchAlert('')}
                className="px-2.5 py-1 rounded-full bg-white text-sky-900 font-bold"
              >
                ปิด
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <div className="font-extrabold text-sm sm:text-base text-[#111111]">
              มีมี่ • ผู้ช่วยดูแลและเพื่อนคู่คิด
            </div>
            <div className="text-[11px] text-slate-500">
              {userName} • จำในเครื่อง {localMemoryBank.length} เรื่อง • Log {dbAndLogTrail.length} รายการ • {statusNote}
            </div>
          </div>

          <select
            aria-label="ความสัมพันธ์"
            value={relationRole}
            onChange={(e) => setRelationRole(e.target.value as typeof relationRole)}
            className="h-9 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 outline-none"
          >
            <option value="friend">เพื่อนซี้</option>
            <option value="sibling">พี่น้อง</option>
            <option value="lover">คนรัก</option>
            <option value="parent">ครอบครัว</option>
          </select>
        </div>

        {showMoreControls && (
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
            <select
              aria-label="สมอง AI"
              value={selectedBrain}
              onChange={(e) => setSelectedBrain(e.target.value as BrainSourceId)}
              className="h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none"
            >
              {BRAIN_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="เพศผู้ใช้งาน"
              value={userGender}
              onChange={(e) => setUserGender(e.target.value as typeof userGender)}
              className="h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 outline-none"
            >
              <option value="male">ผู้ใช้งาน: ชาย</option>
              <option value="female">ผู้ใช้งาน: หญิง</option>
            </select>

            <button
              type="button"
              onClick={() => setAutoNudgeEnabled((v) => !v)}
              className={`h-9 px-3 rounded-xl text-xs font-bold transition ${
                autoNudgeEnabled ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {autoNudgeEnabled ? 'สะกิดอัตโนมัติ: เปิด' : 'สะกิดอัตโนมัติ: ปิด'}
            </button>
          </div>
        )}

        <MimiChatStreamModule
          messages={chatHistory}
          isSending={isSending}
          onSpeakMessage={(plain) => speakMessageNow(plain, true)}
        />

        {activeFollowUp && (
          <div className="p-3 rounded-2xl bg-amber-50/90 border border-amber-200 space-y-1.5 text-xs text-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="font-extrabold text-amber-950">{activeFollowUp.headline}</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-200/80 text-[10px] font-bold text-amber-950">
                  {DEPARTMENT_LABEL_MAP[activeFollowUp.department]}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveFollowUp(null)}
                className="text-[11px] font-bold text-amber-800 shrink-0"
              >
                ปิด
              </button>
            </div>

            {activeFollowUp.questions.length > 0 && (
              <ul className="list-disc pl-4 space-y-0.5">
                {activeFollowUp.questions.map((qText) => (
                  <li key={qText}>{qText}</li>
                ))}
              </ul>
            )}

            {activeFollowUp.careTips.length > 0 && (
              <div className="pt-1 border-t border-amber-200/80 space-y-0.5 text-amber-950">
                {activeFollowUp.careTips.map((tip) => (
                  <div key={tip}>• {tip}</div>
                ))}
              </div>
            )}

            {activeFollowUp.urgentHint && (
              <div className="font-bold text-rose-700">{activeFollowUp.urgentHint}</div>
            )}
          </div>
        )}

        {pendingMedia && (
          <div className="p-2 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {pendingMedia.previewUrl && (
                <img
                  src={pendingMedia.previewUrl}
                  alt={pendingMedia.label}
                  className="w-10 h-10 rounded-xl object-cover shrink-0"
                />
              )}
              <span className="font-bold text-emerald-950 truncate">{pendingMedia.label}</span>
            </div>
            <button
              type="button"
              onClick={() => setPendingMedia(null)}
              className="px-2.5 py-1 rounded-full bg-white text-slate-700 font-bold shrink-0"
            >
              ยกเลิก
            </button>
          </div>
        )}

        <MimiDrawerPanelsModule
          vulnerableMode={vulnerableMode}
          onToggleVulnerableMode={handleToggleVulnerable}
          onSpeakLastReply={handleSpeakLatestReply}
          onSendSignAction={handleSendSignAction}
          speakerLoudEnabled={speakerLoudEnabled}
          onToggleSpeakerLoud={() => setSpeakerLoudEnabled((v) => !v)}
          onSpokenTranscript={(spoken, breathHint) => {
            void handleSendChat(spoken, breathHint);
          }}
          onAttachMedia={(media) => setPendingMedia(media)}
          memoryCount={localMemoryBank.length}
          teachTopic={teachTopic}
          teachAnswer={teachAnswer}
          onChangeTeachTopic={setTeachTopic}
          onChangeTeachAnswer={setTeachAnswer}
          onSubmitTeach={handleTeachMimiDirectly}
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSendChat(promptInput);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder="พิมพ์คุยหรือเล่าอาการให้มีมี่ได้เลยค่ะ..."
            className="flex-1 h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#111111] outline-none focus:border-[#06C755]"
          />
          <button
            type="submit"
            disabled={isSending}
            className="h-12 px-6 rounded-full bg-[#06C755] hover:bg-[#05b34c] disabled:opacity-50 text-white font-bold text-sm transition"
          >
            {isSending ? 'กำลังส่ง...' : 'ส่ง'}
          </button>
        </form>
      </div>
    </GlifeGraphicTemplate>
  );
}