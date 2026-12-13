'use client';
import React, { useState } from 'react';

interface Props {
  userName: string;
  onLogAction: (detail: string) => void;
}

export default function FrontProfileAccountMenuModule({ userName, onLogAction }: Props) {
  const [subProfiles, setSubProfiles] = useState<string[]>([
    `${userName} (โปรไฟล์หลัก)`,
    'คุณปู่ / คุณย่า (โปรไฟล์ผู้สูงอายุ)',
  ]);
  const [newSubName, setNewSubName] = useState<string>('');
  const [planTier, setPlanTier] = useState<'STANDARD' | 'FAMILY_CARE'>('FAMILY_CARE');
  const [twoStepGuard, setTwoStepGuard] = useState<boolean>(true);
  const [statusMsg, setStatusMsg] = useState<string>('พร้อมจัดการโปรไฟล์เสริมและบัญชีค่ะ');

  const handleAddSubProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSubName.trim();
    if (!clean) return;
    setSubProfiles((prev) => [...prev, `${clean} (โปรไฟล์เสริม)`]);
    setNewSubName('');
    const note = `เพิ่มโปรไฟล์เสริม: "${clean}"`;
    setStatusMsg(note);
    onLogAction(note);
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-extrabold text-slate-900">
            โปรไฟล์ & โปรไฟล์เสริม ({subProfiles.length})
          </div>
          <div className="text-xs text-slate-500">
            สลับโปรไฟล์คนในบ้านหรือผู้สูงอายุได้ง่ายโดยไม่ปะปนกัน
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            const next = !twoStepGuard;
            setTwoStepGuard(next);
            const note = `ยืนยันตัวตนบัญชีสองชั้น: ${next ? 'เปิด' : 'ปิด'}`;
            setStatusMsg(note);
            onLogAction(note);
          }}
          className={`px-4 py-2 rounded-full text-xs font-extrabold transition ${
            twoStepGuard
              ? 'bg-[#06C755] text-white'
              : 'bg-white border border-slate-300 text-slate-700'
          }`}
        >
          {twoStepGuard ? 'ล็อกบัญชี 2 ชั้น: เปิด' : 'ล็อกบัญชี 2 ชั้น: ปิด'}
        </button>
      </div>

      <form onSubmit={handleAddSubProfile} className="flex gap-2">
        <input
          type="text"
          value={newSubName}
          onChange={(e) => setNewSubName(e.target.value)}
          placeholder="เพิ่มชื่อโปรไฟล์เสริม เช่น คุณยาย น้อง หรือผู้ดูแล..."
          className="flex-1 min-h-[44px] px-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-[#06C755]"
        />
        <button
          type="submit"
          className="min-h-[44px] px-5 rounded-full bg-slate-900 text-white text-xs font-bold"
        >
          เพิ่มโปรไฟล์
        </button>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {subProfiles.map((sp) => (
          <span
            key={sp}
            className="px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-950"
          >
            {sp}
          </span>
        ))}
      </div>

      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-extrabold text-slate-900">ระดับบริการสมาชิก</div>
          <div className="text-xs text-slate-500">
            {planTier === 'FAMILY_CARE'
              ? 'แพ็กเกจดูแลครอบครัว & กลุ่มเปราะบาง (เต็มรูปแบบ)'
              : 'แพ็กเกจมาตรฐานทั่วไป'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            const next = planTier === 'FAMILY_CARE' ? 'STANDARD' : 'FAMILY_CARE';
            setPlanTier(next);
            const note = `เปลี่ยนระดับบริการเป็น: ${next}`;
            setStatusMsg(note);
            onLogAction(note);
          }}
          className="px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-bold"
        >
          สลับระดับบริการ
        </button>
      </div>

      <div className="text-xs font-semibold text-emerald-800">{statusMsg}</div>
    </div>
  );
}
