'use client';
import React from 'react';

export interface SignLanguageCard {
  id: string;
  signTitle: string;
  gestureGuide: string;
  spokenPhrase: string;
  isUrgent?: boolean;
}

const SIGN_CARDS: SignLanguageCard[] = [
  {
    id: 'SIGN-HELLO',
    signTitle: 'สวัสดี / ทักทาย',
    gestureGuide: 'ยกฝ่ามือขึ้นระดับอก โบกมือเบา ๆ ไปมาพร้อมรอยยิ้ม',
    spokenPhrase: 'สวัสดีค่ะ มีอะไรให้มีมี่ช่วยดูแลในวันนี้ไหมคะ?',
  },
  {
    id: 'SIGN-PAIN',
    signTitle: 'เจ็บ / ปวด / ไม่สบาย',
    gestureGuide: 'ชี้นิ้วไปยังจุดที่ปวดหรือเอามือแตะขมับ/หน้าอกช้า ๆ',
    spokenPhrase: 'ผู้ใช้งานส่งสัญญาณว่ามีอาการเจ็บหรือปวด ต้องการให้มีมี่ช่วยซักอาการและดูแลค่ะ',
  },
  {
    id: 'SIGN-WATER-MED',
    signTitle: 'ขอน้ำ / ขอยา / พักผ่อน',
    gestureGuide: 'ทำท่าประคองแก้วน้ำหรือแตะริมฝีปากเบา ๆ',
    spokenPhrase: 'ผู้ใช้งานต้องการน้ำดื่ม ยา หรือช่วงเวลาพักผ่อนค่ะ',
  },
  {
    id: 'SIGN-HELP',
    signTitle: 'ขอความช่วยเหลือด่วน',
    gestureGuide: 'โบกมือขึ้นลงชัดเจนหรือกดปุ่มส่งสัญญาณทันที',
    spokenPhrase: 'แจ้งเตือนกลุ่มเปราะบาง: ต้องการความช่วยเหลือด่วนค่ะ',
    isUrgent: true,
  },
];

interface Props {
  vulnerableMode: boolean;
  onToggleVulnerableMode: () => void;
  onSpeakLastReply: () => void;
  onSendSignAction: (card: SignLanguageCard) => void;
}

export default function MimiVulnerableCareModule({
  vulnerableMode,
  onToggleVulnerableMode,
  onSpeakLastReply,
  onSendSignAction,
}: Props) {
  return (
    <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-extrabold text-emerald-950">
            โหมดกลุ่มเปราะบาง • ลำโพงอ่านชัด & ภาษามือสื่อสาร
          </div>
          <div className="text-[11px] text-emerald-800">
            รองรับผู้สูงอายุ ผู้ป่วยติดเตียง ผู้บกพร่องทางการได้ยิน/การพูด บันทึกลง DB & Log ทุกครั้ง
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onSpeakLastReply}
            className="px-3.5 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition"
          >
            ลำโพงอ่านข้อความล่าสุด
          </button>

          <button
            type="button"
            onClick={onToggleVulnerableMode}
            className={`px-3.5 py-2 rounded-full text-xs font-extrabold transition ${
              vulnerableMode
                ? 'bg-[#06C755] text-white'
                : 'bg-white border border-emerald-300 text-emerald-900'
            }`}
          >
            {vulnerableMode ? 'โหมดกลุ่มเปราะบาง: เปิดอยู่' : 'เปิดโหมดกลุ่มเปราะบาง'}
          </button>
        </div>
      </div>

      {/* การ์ดภาษามือ & สัญลักษณ์สื่อสารสำหรับกลุ่มเปราะบาง */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {SIGN_CARDS.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onSendSignAction(card)}
            className={`text-left p-3 rounded-xl border transition space-y-1 ${
              card.isUrgent
                ? 'bg-rose-50 border-rose-200 hover:bg-rose-100/70'
                : 'bg-white border-emerald-200/80 hover:bg-emerald-50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-xs font-extrabold ${
                  card.isUrgent ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                ภาษามือ: {card.signTitle}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                ส่ง + อ่านลำโพง
              </span>
            </div>
            <div className="text-[11px] text-slate-600 leading-snug">
              ท่าทาง: {card.gestureGuide}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
