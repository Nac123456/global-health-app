'use client';
import React, { useState } from 'react';
import GlifeModuleTemplate from '@/components/core/GlifeModuleTemplate';
import { safeGlobalFetch } from '@/lib/glife-global-core';
import { GlifeSessionUser } from './AuthProfileModule';

export default function HealthVitalsModule({ user }: { user: GlifeSessionUser }) {
  const [sysBp, setSysBp] = useState('');
  const [diaBp, setDiaBp] = useState('');
  const [sugar, setSugar] = useState('');
  const [medNote, setMedNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ riskFlag: string; advice: string } | null>(null);

  const handleSaveVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await safeGlobalFetch<{ ok: boolean; riskFlag: string; advice: string }>('/api/modules/vitals', {
      method: 'POST',
      body: JSON.stringify({
        userId: user.id,
        staffCode: user.staffCode || 'STAFF-001',
        sysBp,
        diaBp,
        bloodSugar: sugar,
        medNote,
      }),
    });
    setLoading(false);

    if (res.ok && res.data) {
      setFeedback({ riskFlag: res.data.riskFlag, advice: res.data.advice });
      setMedNote('');
    } else {
      // ดักเน็ตหลุด: เก็บคิวไว้ในเครื่องมือถือรอส่งอัตโนมัติเมื่อเน็ตมา
      const queue = JSON.parse(localStorage.getItem('glife_offline_queue') || '[]');
      queue.push({ url: '/api/modules/vitals', body: { userId: user.id, sysBp, diaBp, bloodSugar: sugar, medNote }, time: Date.now() });
      localStorage.setItem('glife_offline_queue', JSON.stringify(queue));
      setFeedback({
        riskFlag: 'OFFLINE_SAVED',
        advice: '📴 ขณะนี้ไม่มีสัญญาณอินเทอร์เน็ต ระบบบันทึกข้อมูลไว้ในเครื่องมือถือของคุณแล้ว และจะส่งเข้าฐานข้อมูลให้อัตโนมัติทันทีที่เน็ตกลับมาค่ะ!',
      });
    }
  };

  return (
    <GlifeModuleTemplate
      icon="💓"
      title={`บันทึกความดัน น้ำตาล & เตือนทานยา (${user.displayName})`}
      subtitle="ดักจับค่าความดัน/น้ำตาลวิกฤตอัตโนมัติ • รองรับการทำงานออฟไลน์เมื่อไม่มีเน็ต"
      accentColor="amber"
    >
      <form onSubmit={handleSaveVitals} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">ความดันตัวบน (SYS)</label>
            <input type="number" value={sysBp} onChange={(e) => setSysBp(e.target.value)} placeholder="เช่น 120" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">ความดันตัวล่าง (DIA)</label>
            <input type="number" value={diaBp} onChange={(e) => setDiaBp(e.target.value)} placeholder="เช่น 80" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">ค่าน้ำตาลในเลือด (mg/dL)</label>
            <input type="number" value={sugar} onChange={(e) => setSugar(e.target.value)} placeholder="เช่น 95" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-slate-300 mb-1">บันทึกการทานยา / เวลาเตือนทานยาประจำวัน (เข้ารหัส)</label>
          <input type="text" value={medNote} onChange={(e) => setMedNote(e.target.value)} placeholder="เช่น ยาลดความดัน หลังอาหารเช้า 08:00 น." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
        </div>

        <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 text-sm font-bold shadow-lg">
          {loading ? 'กำลังบันทึกและวิเคราะห์ค่าสุขภาพ...' : '💾 บันทึกค่าสุขภาพ & ตรวจสอบความเสี่ยง'}
        </button>
      </form>

      {feedback && (
        <div className={`mt-4 p-3.5 rounded-2xl border text-xs leading-relaxed font-semibold ${feedback.riskFlag.includes('ALERT') ? 'bg-rose-950/60 border-rose-500 text-rose-200' : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'}`}>
          {feedback.advice}
        </div>
      )}
    </GlifeModuleTemplate>
  );
}
