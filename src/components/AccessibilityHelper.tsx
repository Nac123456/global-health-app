'use client';
import React, { useState } from 'react';

interface AccessibilityProps {
  lastMimiText: string;
  onSpeakText: (text: string) => void;
  onStopSpeech: () => void;
  onVoiceSend: (spokenText: string) => void;
}

const SIGN_CARDS = [
  { icon: '🤕', label: 'ปวดหัว / เวียนหัว', signDesc: 'ยกมือแตะขมับทั้งสองข้าง แล้วหมุนวนเบาๆ' },
  { icon: '🤒', label: 'มีไข้ / ตัวร้อน', signDesc: 'วางหลังมือแตะหน้าผาก พร้อมพัดมือข้างแก้ม' },
  { icon: '💊', label: 'ขอยา / กินยา', signDesc: 'ทำท่าหยิบเม็ดยาเข้าปาก แล้วทำท่าดื่มน้ำตาม' },
  { icon: '🫀', label: 'แน่นหน้าอก / หอบ', signDesc: 'วางฝ่ามือทาบกลางหน้าอก หายใจเข้าออกช้าๆ' },
  { icon: '🚑', label: 'ฉุกเฉิน / ช่วยด้วย', signDesc: 'โบกมือทั้งสองข้างเหนือศีรษะสลับไปมาเร็วๆ' },
  { icon: '👨‍⚕️', label: 'ต้องการพบหมอ', signDesc: 'ใช้นิ้วชี้และนิ้วกลางแตะที่ข้อมือด้านใน (จับชีพจร)' },
];

export default function AccessibilityHelper({
  lastMimiText,
  onSpeakText,
  onStopSpeech,
  onVoiceSend,
}: AccessibilityProps) {
  const [largeFont, setLargeFont] = useState(false);
  const [showSignLanguage, setShowSignLanguage] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');

  const handleToggleLargeFont = () => {
    const next = !largeFont;
    setLargeFont(next);
    if (typeof document !== 'undefined') {
      document.documentElement.style.fontSize = next ? '125%' : '100%';
    }
  };

  const handleStartVoice = () => {
    try {
      const SpeechRecognition =
        (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        setVoiceStatus('เบราว์เซอร์นี้ไม่รองรับไมโครโฟน กรุณาใช้ Google Chrome ครับ');
        return;
      }

      const recognition = new SpeechRecognition();
      recognition.lang = 'th-TH';
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceStatus('กำลังฟังเสียงพูดของคุณ... พูดอาการหรือข้อความได้เลยค่ะ');
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognition.onerror = () => {
        setIsListening(false);
        setVoiceStatus('ไม่ได้ยินเสียงพูด กรุณากดปุ่มไมโครโฟนแล้วลองพูดอีกครั้งค่ะ');
      };
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setVoiceStatus(`ได้ยินว่า: "${transcript}" (กำลังส่งให้มีมี่...)`);
          onVoiceSend(transcript);
        }
      };

      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceStatus('ไม่สามารถเปิดไมโครโฟนได้ กรุณาอนุญาตการใช้ไมโครโฟนบนเบราว์เซอร์');
    }
  };

  return (
    <section
      aria-label="แถบเครื่องมือช่วยเหลือผู้สูงอายุ ผู้พิการทางการได้ยิน และผู้พิการทางสายตา"
      className="rounded-xl border border-amber-500/40 bg-slate-900/95 p-4 space-y-3 shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-amber-300">
            ♿ โหมดดูแลทุกคน (ไม่ทิ้งใครไว้ข้างหลัง)
          </h2>
          <p className="text-xs text-slate-300">
            รองรับผู้สูงอายุ (ลำโพง/ตัวใหญ่) • ผู้พิการทางการได้ยิน (ภาษามือ) • ผู้พิการทางสายตา (สั่งด้วยเสียง)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 1. ปุ่มลำโพงขนาดใหญ่สำหรับผู้สูงอายุและคนตาบอด */}
          <button
            type="button"
            onClick={() => onSpeakText(lastMimiText)}
            aria-label="กดเพื่อฟังเสียงอ่านข้อความล่าสุดของมีมี่"
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow"
          >
            🔊 ฟังเสียงมีมี่ดังๆ
          </button>

          <button
            type="button"
            onClick={onStopSpeech}
            aria-label="หยุดเสียงอ่าน"
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-600"
          >
            🔇 หยุดเสียง
          </button>

          {/* 2. ปุ่มขยายตัวอักษรสำหรับผู้สูงอายุ */}
          <button
            type="button"
            onClick={handleToggleLargeFont}
            aria-pressed={largeFont}
            className={`px-3.5 py-2 rounded-lg font-bold text-xs sm:text-sm border ${
              largeFont
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-800 text-amber-200 border-amber-500/40 hover:bg-slate-700'
            }`}
          >
            🔍 {largeFont ? 'ตัวอักษร: ใหญ่พิเศษ' : 'ขยายตัวอักษร (ผู้สูงอายุ)'}
          </button>

          {/* 3. ปุ่มไมโครโฟนพูดแทนพิมพ์สำหรับผู้พิการทางสายตา */}
          <button
            type="button"
            onClick={handleStartVoice}
            aria-label="กดเพื่อพูดคุยกับมีมี่ด้วยเสียงแทนการพิมพ์"
            className={`px-3.5 py-2 rounded-lg font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow ${
              isListening
                ? 'bg-rose-600 animate-pulse text-white'
                : 'bg-sky-600 hover:bg-sky-500 text-white'
            }`}
          >
            🎙️ {isListening ? 'กำลังฟังเสียงพูด...' : 'พูดคุยด้วยเสียง (คนตาบอด)'}
          </button>

          {/* 4. ปุ่มเปิด/ปิดภาษามือสำหรับผู้พิการทางการได้ยิน */}
          <button
            type="button"
            onClick={() => setShowSignLanguage(!showSignLanguage)}
            aria-pressed={showSignLanguage}
            className={`px-3.5 py-2 rounded-lg font-bold text-xs sm:text-sm border ${
              showSignLanguage
                ? 'bg-purple-600 text-white border-purple-400'
                : 'bg-slate-800 text-purple-200 border-purple-500/40 hover:bg-slate-700'
            }`}
          >
            🤟 {showSignLanguage ? 'ปิดหน้าต่างภาษามือ' : 'ภาษามือ (คนหูหนวก)'}
          </button>
        </div>
      </div>

      {voiceStatus && (
        <div role="status" aria-live="polite" className="text-xs text-sky-300 bg-sky-950/60 border border-sky-700/50 rounded-lg px-3 py-2">
          {voiceStatus}
        </div>
      )}

      {showSignLanguage && (
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <p className="text-xs font-semibold text-purple-300">
            🤟 แผงสื่อสารภาษามือและสัญลักษณ์อาการป่วย (กดที่การ์ดเพื่อส่งข้อความให้มีมี่ทันที):
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {SIGN_CARDS.map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={() => onVoiceSend(`ผู้ใช้งานสื่อสารด้วยภาษามือว่า: ${card.label}`)}
                className="text-left p-2.5 rounded-lg bg-slate-950 hover:bg-purple-950/40 border border-slate-800 hover:border-purple-500/50 transition flex items-start gap-2.5"
              >
                <span className="text-2xl" aria-hidden="true">{card.icon}</span>
                <div>
                  <div className="text-xs font-bold text-slate-100">{card.label}</div>
                  <div className="text-[11px] text-slate-400 leading-snug mt-0.5">ท่าทาง: {card.signDesc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
