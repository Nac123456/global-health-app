'use client';
import type { GlifeSessionUser } from './AuthProfileModule';
import React, { useState } from 'react';
import GlifeGraphicTemplate, {
  glifeDecryptFromDb,
  glifeEncryptForDb,
} from '../core/GlifeGraphicTemplate';

export interface MimiChatItem {
  id: string;
  sender: 'mimi' | 'user';
  cipherText: string;
  timeStr: string;
  tag: string;
  nodesCount: number;
}

interface Props {
  user?: GlifeSessionUser;
  onLogout?: () => void;
  userName?: string;
  userPhone?: string;
  userId?: string;
  staffId?: string;
  onNavigateTab?: (tab: 'mimi' | 'screening' | 'vitals' | 'sos' | 'auth') => void;
  onEditProfile?: () => void;
}

const QUICK_PROMPTS = [
  { icon: '🔔', label: 'ให้มีมี่สะกิดเตือนดูแลสุขภาพ' },
  { icon: '🤕', label: 'เพลียๆ ปวดหัว' },
  { icon: '💪', label: 'ขอกำลังใจหน่อย' },
  { icon: '🗣️', label: 'คุยเล่นกับมีมี่' },
];

export default function MimiCompanionModule({
  userName = 'kong',
  userPhone = '+66826989197',
  userId = 'USR-KONG-001',
  staffId = 'STAFF-001',
  onNavigateTab,
  onEditProfile,
}: Props) {
  const [toneMode, setToneMode] = useState<'bestie' | 'nurse' | 'doctor' | 'gentle'>('bestie');
  const [replyStyle, setReplyStyle] = useState<'auto' | 'short' | 'voice'>('auto');
  const [inputText, setInputText] = useState<string>('');
  const [voiceActive, setVoiceActive] = useState<boolean>(false);

  const [messages, setMessages] = useState<MimiChatItem[]>(() => {
    const initialText = `เฮ้เพื่อนซี้ ${userName}! 💛✨ หายไปแป๊บเดียวมีมี่คิดถึงแล้วนะ วันนี้สุขภาพกายและใจเป็นไงบ้าง เล่าให้ฟังหน่อยสิ!`;
    const env = glifeEncryptForDb(initialText, {
      channel: 'MIMI-WELCOME-DB',
      guardToken: 'DORA-GUARD-000.5',
    });
    return [
      {
        id: 'MSG-INIT-01',
        sender: 'mimi',
        cipherText: env.cipher,
        timeStr: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
        tag: 'มีมี่สะกิดทักทายอัตโนมัติ',
        nodesCount: env.multiContinentRefs.length,
      },
    ];
  });

  const speakMessage = (text: string) => {
    if (!voiceActive && replyStyle !== 'voice') return;
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'th-TH';
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // ป้องกันเออเร่อเรื่องเสียงไม่ให้กระทบหน้าจอ
    }
  };

  const buildMimiReply = (rawInput: string): string => {
    if (rawInput.includes('ปวดหัว') || rawInput.includes('เพลีย')) {
      return `รับทราบเลยค่ะ ${userName} ตอนนี้ปวดหัวระดับไหนคะ มีไข้ ตาพร่า หรือวัดความดันไว้บ้างไหม บอกมีมี่ได้เลย เดี๋ยวมีมี่ช่วยประเมินและบันทึกเข้ารหัสให้ค่ะ`;
    }
    if (rawInput.includes('สะกิดเตือน')) {
      return `จัดให้เลยค่ะ! มีมี่ตั้งรอบสะกิดเตือนดื่มน้ำ พักสายตา และตรวจสุขภาพประจำวันให้ ${userName} เรียบร้อยแล้วค่ะ`;
    }
    if (rawInput.includes('กำลังใจ')) {
      return `ส่งพลังใจก้อนโตให้ ${userName} เลยนะคะ 💛 เหนื่อยก็พักสักนิด มีมี่อยู่ข้าง ๆ คอยดูแลเสมอค่ะ!`;
    }
    if (toneMode === 'doctor' || toneMode === 'nurse') {
      return `รับข้อมูล "${rawInput}" เรียบร้อยค่ะ คุณ ${userName} มีอาการอื่นร่วมด้วยหรือทานยาอะไรไปก่อนหน้านี้ไหมคะ?`;
    }
    return `มีมี่ได้รับข้อความ "${rawInput}" แล้วนะ ${userName}! ทุกคำถามและเรื่องที่คุยเล่นกับมีมี่ถูกเข้ารหัสพร้อมบันทึกเวลาและพิกัด 6 ทวีปให้ปลอดภัยเรียบร้อยค่ะ`;
  };
  const handleSendText = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean) return;

    const nowTime = new Date().toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userEnv = glifeEncryptForDb(clean, {
      channel: 'MIMI-USER-MSG-DB',
      guardToken: 'DORA-GUARD-000.5',
    });

    const userMsgItem: MimiChatItem = {
      id: `USR-${Date.now()}`,
      sender: 'user',
      cipherText: userEnv.cipher,
      timeStr: nowTime,
      tag: 'เข้ารหัสส่งลง DB แล้ว',
      nodesCount: userEnv.multiContinentRefs.length,
    };

    setMessages((prev) => [...prev, userMsgItem]);
    setInputText('');

    let replyPlain = '';
    let replyTag = 'ถอดรหัสแสดงผลบนเทมเพลต';

    try {
      const actorIdentifier =
        user?.phoneOrRef || userPhone || userId || 'GUEST_USER';

      const res = await fetch('/api/mimi/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          actorRef: actorIdentifier,
          relationRole: toneMode === 'gentle' ? 'lover' : 'friend',
        }),
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.ok && typeof data?.reply === 'string' && data.reply.trim()) {
        replyPlain = data.reply.trim();
        replyTag = data.provider
          ? `${data.provider} • ถอดรหัสแสดงผลบนเทมเพลต`
          : 'AI ตอบกลับ • ถอดรหัสแสดงผลบนเทมเพลต';
      } else {
        replyPlain = buildMimiReply(clean);
        replyTag = 'โหมดสำรอง • ถอดรหัสแสดงผลบนเทมเพลต';
      }
    } catch {
      replyPlain = buildMimiReply(clean);
      replyTag = 'โหมดสำรอง • ถอดรหัสแสดงผลบนเทมเพลต';
    }

    const mimiEnv = glifeEncryptForDb(replyPlain, {
      channel: 'MIMI-AI-REPLY-DB',
      guardToken: 'DORA-GUARD-000.5',
    });

    setMessages((prev) => [
      ...prev,
      {
        id: `MIMI-${Date.now() + 1}`,
        sender: 'mimi',
        cipherText: mimiEnv.cipher,
        timeStr: new Date().toLocaleTimeString('th-TH', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        tag: replyTag,
        nodesCount: mimiEnv.multiContinentRefs.length,
      },
    ]);

    speakMessage(replyPlain);
  };

  return (
    <GlifeGraphicTemplate
      meta={{
        moduleId: 'MOD-MIMI-200',
        moduleName: 'G-LIFE Global Care • มีมี่เพื่อนซี้คู่ใจ & คัดกรองสุขภาพ',
        userId,
        staffId,
        areaScope: 'GLOBAL -> 6-CONTINENTS -> MIMI-CARE',
        approvalStatus: 'ENCRYPTED-ACTIVE',
        cartoonGuardToken: 'DORA-GUARD-000.5',
      }}
      topRightSlot={
        <button
          type="button"
          aria-pressed={voiceActive}
          onClick={() => {
            const next = !voiceActive;
            setVoiceActive(next);
            if (next && messages.length > 0) {
              const lastPlain = glifeDecryptFromDb(messages[messages.length - 1].cipherText);
              speakMessage(lastPlain);
            }
          }}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${
            voiceActive
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
          }`}
        >
          {voiceActive ? '🔊 เสียงมีมี่: เปิด' : '🔇 เสียงมีมี่: ปิด'}
        </button>
      }
      footerSlot="ทุกข้อความ & การคุยเล่นเข้ารหัสลง DB + ถอดรหัสขึ้นเทมเพลต + พิกัด 6 ทวีป"
    >
      <div className="space-y-5">
        {/* แถบเมนูโมดูลแยกส่วน (1 เมนู = 1 โมดูล) */}
        <nav
          aria-label="แถบสลับโมดูลหลักของ G-LIFE"
          className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80"
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab?.('mimi')}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 text-white font-extrabold text-xs shadow-sm"
            >
              💞 มีมี่คู่ใจ
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab?.('screening')}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 font-bold text-xs transition"
            >
              🩺 คัดกรอง
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab?.('vitals')}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 font-bold text-xs transition"
            >
              💊 ความดัน/ยา
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab?.('sos')}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-extrabold text-xs transition"
            >
              🚨 SOS ฉุกเฉิน
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab?.('auth')}
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs shadow-sm transition"
          >
            🪪 สมัครสมาชิก / ยืนยัน OTP
          </button>
        </nav>

        {/* ส่วนหัวข้อมูลผู้ใช้งาน & การปรับบุคลิกมีมี่ */}
        <div className="p-4 rounded-3xl bg-gradient-to-r from-sky-50 via-white to-pink-50 border border-sky-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className="w-12 h-12 rounded-2xl bg-gradient-to-br from-fuchsia-500 to-sky-500 text-white font-black flex items-center justify-center text-xl shadow"
            >
              👩‍⚕️
            </div>
            <div>
              <div className="font-black text-slate-900 text-base flex items-center gap-2">
                <span>มีมี่ • เพื่อนซี้คู่ใจ & ผู้ช่วยสุขภาพ</span>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              </div>
              <div className="text-xs text-slate-600 font-medium">
                ดูแลคุณ: <span className="font-bold text-slate-900">{userName}</span> ({userPhone})
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="เลือกบทบาทของมีมี่"
              value={toneMode}
              onChange={(e) => setToneMode(e.target.value as typeof toneMode)}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 font-bold text-xs outline-none"
            >
              <option value="bestie">💛 เพื่อนซี้คู่ใจ</option>
              <option value="nurse">🩺 พยาบาลดูแลใกล้ชิด</option>
              <option value="doctor">👨‍⚕️ คุณหมอซักประวัติ</option>
              <option value="gentle">🌈 อ่อนโยนสำหรับเด็ก/ผู้สูงอายุ</option>
            </select>

            <select
              aria-label="เลือกรูปแบบการตอบกลับ"
              value={replyStyle}
              onChange={(e) => setReplyStyle(e.target.value as typeof replyStyle)}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 font-bold text-xs outline-none"
            >
              <option value="auto">✨ อัตโนมัติ</option>
              <option value="short">⚡ กระชับอ่านไว</option>
              <option value="voice">🔊 อ่านออกเสียงทุกข้อความ</option>
            </select>

            <button
              type="button"
              onClick={() => (onEditProfile ? onEditProfile() : onNavigateTab?.('auth'))}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition"
            >
              ✏️ แก้ไขข้อมูล (OTP)
            </button>
          </div>
        </div>

        {/* พื้นที่ข้อความแชต (ถอดรหัสจากแพ็กเกจ DB ขึ้นมาแสดงผลบนเทมเพลต) */}
        <div
          aria-live="polite"
          className="min-h-[240px] max-h-[340px] overflow-y-auto p-4 rounded-3xl bg-slate-50/90 border border-slate-200/90 space-y-3"
        >
          {messages.map((msg) => {
            const decryptedPlain = glifeDecryptFromDb(msg.cipherText);
            const isMimi = msg.sender === 'mimi';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMimi ? 'items-start' : 'items-end'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[78%] p-4 rounded-2xl shadow-xs space-y-1.5 ${
                    isMimi
                      ? 'bg-white border border-sky-200 text-slate-900'
                      : 'bg-gradient-to-r from-sky-600 to-teal-600 text-white'
                  }`}
                >
                  <p className="font-medium leading-relaxed">{decryptedPlain}</p>
                  <div
                    className={`text-[10px] flex flex-wrap items-center justify-between gap-2 pt-1 border-t ${
                      isMimi
                        ? 'border-slate-100 text-slate-500'
                        : 'border-white/20 text-sky-100'
                    }`}
                  >
                    <span>{msg.timeStr}</span>
                    <span>
                      🔐 {msg.tag} • {msg.nodesCount} ทวีป
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* ปุ่มด่วนสำหรับทุกกลุ่มวัยและผู้ไม่สะดวกพิมพ์ */}
        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleSendText(item.label)}
              className="min-h-[46px] px-4 py-2 rounded-2xl bg-white hover:bg-sky-50 border border-slate-300 text-slate-800 font-bold text-xs shadow-2xs transition"
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>

        {/* ช่องพิมพ์ส่งข้อความ */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendText(inputText);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="พิมพ์คุยกับมีมี่ ถามอาการ หรือคุยเล่นได้เลยค่ะ (เข้ารหัสลง DB ทุกข้อความ)..."
            className="flex-1 min-h-[52px] px-4 py-3 rounded-2xl bg-white border-2 border-slate-300 text-slate-900 font-medium focus:border-sky-600 outline-none"
          />
          <button
            type="submit"
            className="min-h-[52px] px-7 py-3 rounded-2xl bg-gradient-to-r from-sky-600 via-teal-600 to-emerald-600 hover:from-sky-500 hover:to-emerald-500 text-white font-extrabold shadow-md transition"
          >
            🚀 ส่งข้อความ
          </button>
        </form>
      </div>
    </GlifeGraphicTemplate>
  );
}

