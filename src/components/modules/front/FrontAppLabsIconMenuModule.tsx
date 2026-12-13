'use client';
import React, { useState } from 'react';

interface Props {
  userName: string;
  onLogAction: (detail: string) => void;
}

export default function FrontAppLabsIconMenuModule({ userName, onLogAction }: Props) {
  const [selectedIcon, setSelectedIcon] = useState<'GREEN_LINE' | 'CARE_HEART' | 'ELDER_BIG'>(
    'GREEN_LINE'
  );
  const [labBreathCoach, setLabBreathCoach] = useState<boolean>(true);
  const [labSignAutoSpeak, setLabSignAutoSpeak] = useState<boolean>(true);
  const [statusMsg, setStatusMsg] = useState<string>('พร้อมปรับไอคอนแอปและทดลอง G-LIFE Labs ค่ะ');

  const chooseIcon = (iconId: typeof selectedIcon, label: string) => {
    setSelectedIcon(iconId);
    const note = `เลือกไอคอนแอป: ${label} สำหรับ ${userName}`;
    setStatusMsg(note);
    onLogAction(note);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="text-sm font-extrabold text-slate-900">เลือกไอคอนแอปหน้าจอหลัก</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => chooseIcon('GREEN_LINE', 'เขียว G-LIFE มาตรฐาน')}
            className={`p-3.5 rounded-2xl border text-left space-y-1 transition ${
              selectedIcon === 'GREEN_LINE'
                ? 'bg-emerald-50 border-[#06C755] ring-2 ring-[#06C755]/25'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="text-xs font-extrabold text-slate-900">เขียว G-LIFE มาตรฐาน</div>
            <div className="text-[11px] text-slate-600">คลีน สบายตา อ่านง่ายทุกวัย</div>
          </button>

          <button
            type="button"
            onClick={() => chooseIcon('CARE_HEART', 'โหมดดูแลครอบครัว & มีมี่')}
            className={`p-3.5 rounded-2xl border text-left space-y-1 transition ${
              selectedIcon === 'CARE_HEART'
                ? 'bg-emerald-50 border-[#06C755] ring-2 ring-[#06C755]/25'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="text-xs font-extrabold text-slate-900">โหมดดูแลครอบครัว & มีมี่</div>
            <div className="text-[11px] text-slate-600">เน้นการสื่อสารและติดตามอาการ</div>
          </button>

          <button
            type="button"
            onClick={() => chooseIcon('ELDER_BIG', 'ไอคอนปุ่มใหญ่ผู้สูงอายุ')}
            className={`p-3.5 rounded-2xl border text-left space-y-1 transition ${
              selectedIcon === 'ELDER_BIG'
                ? 'bg-emerald-50 border-[#06C755] ring-2 ring-[#06C755]/25'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="text-xs font-extrabold text-slate-900">ไอคอนปุ่มใหญ่ผู้สูงอายุ</div>
            <div className="text-[11px] text-slate-600">เหมาะกับคนสูงอายุและกลุ่มเปราะบาง</div>
          </button>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
        <div className="text-sm font-extrabold text-slate-900">G-LIFE Labs (ฟีเจอร์ทดลองล้ำสมัย)</div>

        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-900">ตัวช่วยจับจังหวะหายใจ & พักผ่อน</div>
            <div className="text-[11px] text-slate-500">
              แจ้งเตือนให้หายใจลึกและพักสายตาเมื่อใช้งานต่อเนื่อง
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !labBreathCoach;
              setLabBreathCoach(next);
              const note = `G-LIFE Labs จับจังหวะหายใจ: ${next ? 'เปิด' : 'ปิด'}`;
              setStatusMsg(note);
              onLogAction(note);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
              labBreathCoach ? 'bg-[#06C755] text-white' : 'bg-white border border-slate-300 text-slate-700'
            }`}
          >
            {labBreathCoach ? 'เปิดอยู่' : 'ปิดอยู่'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-900">อ่านออกเสียงอัตโนมัติเมื่อกดภาษามือ</div>
            <div className="text-[11px] text-slate-500">
              ช่วยสื่อสารแทนผู้บกพร่องทางการพูดหรือผู้สูงอายุทันที
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !labSignAutoSpeak;
              setLabSignAutoSpeak(next);
              const note = `G-LIFE Labs ภาษามืออ่านออกเสียง: ${next ? 'เปิด' : 'ปิด'}`;
              setStatusMsg(note);
              onLogAction(note);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
              labSignAutoSpeak
                ? 'bg-[#06C755] text-white'
                : 'bg-white border border-slate-300 text-slate-700'
            }`}
          >
            {labSignAutoSpeak ? 'เปิดอยู่' : 'ปิดอยู่'}
          </button>
        </div>
      </div>

      <div className="text-xs font-semibold text-emerald-800">{statusMsg}</div>
    </div>
  );
}
