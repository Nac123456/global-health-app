'use client';
import React, { useState } from 'react';
import GlifeGraphicTemplate from '../../core/GlifeGraphicTemplate';

export default function AdminCoinRateModule() {
  const [rateInput, setRateInput] = useState<string>('1');
  const [spreadInput, setSpreadInput] = useState<string>('5');
  const [rateReason, setRateReason] = useState<string>('ปรับเรตมาตรฐานระบบเหรียญ');
  const [savedNote, setSavedNote] = useState<string>('พร้อมกำหนดเรตเหรียญและซิงก์ลงระบบ');
  const [rateHistory, setRateHistory] = useState<string[]>([]);

  const rateNum = Number(rateInput) || 0;
  const spreadNum = Number(spreadInput) || 0;
  const effectiveRate = Number((rateNum * (1 + spreadNum / 100)).toFixed(4));

  const handleSaveRate = (e: React.FormEvent) => {
    e.preventDefault();
    if (rateNum <= 0) {
      setSavedNote('กรุณาระบุเรตฐานมากกว่า 0 บาทค่ะ');
      return;
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('glife_coin_rate_v1', String(effectiveRate));
    }
    const stamp = new Date().toLocaleTimeString('th-TH');
    const noteText = rateReason.trim() || 'ปรับเรตมาตรฐานระบบเหรียญ';
    const recordLine = `[${stamp}] เรตฐาน ${rateNum} บาท + ส่วนต่าง ${spreadNum}% = ${effectiveRate} บาท/เหรียญ (${noteText})`;
    setRateHistory((prev) => [recordLine, ...prev].slice(0, 15));
    setSavedNote(`บันทึกและซิงก์เรตสุทธิ ${effectiveRate} บาท/เหรียญ เรียบร้อยแล้วค่ะ`);
  };

  return (
    <GlifeGraphicTemplate
      compactHeader
      title="ตั้งค่าเรตเหรียญ & ส่วนต่าง (Admin)"
      subtitle="กำหนดอัตราแลกเปลี่ยน G-LIFE Coins และซิงก์ลงระบบทันที"
      meta={{
        moduleId: 'ADMIN-COIN-RATE',
        moduleName: 'AdminCoinRateModule',
        userId: 'ADMIN-GLIFE',
        staffId: 'STAFF-ADMIN',
        areaScope: 'GLOBAL',
        approvalStatus: 'ACTIVE',
        cartoonGuardToken: 'GLIFE_CARTOON_GUARD_V1',
      }}
    >
      <form onSubmit={handleSaveRate} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">เรตฐาน (บาท / เหรียญ)</label>
            <input type="number" step="0.01" value={rateInput} onChange={(e) => setRateInput(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">ส่วนต่าง (%)</label>
            <input type="number" step="0.1" value={spreadInput} onChange={(e) => setSpreadInput(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold" />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['0.5', '1', '2', '5', '10'].map((br) => (
            <button key={br} type="button" onClick={() => setRateInput(br)} className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700">เรตฐาน {br} บ.</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['0', '5', '10', '15', '20'].map((sp) => (
            <button key={sp} type="button" onClick={() => setSpreadInput(sp)} className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">ส่วนต่าง {sp}%</button>
          ))}
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">หมายเหตุการปรับเรต</label>
          <input type="text" value={rateReason} onChange={(e) => setRateReason(e.target.value)} placeholder="หมายเหตุการปรับเรต" className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs" />
        </div>
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-emerald-900">เรตสุทธิที่ใช้งานจริง: {effectiveRate} บาท / 1 เหรียญ</span>
          <span className="text-[11px] text-emerald-700">{savedNote}</span>
        </div>
        <button type="submit" className="w-full h-10 rounded-full bg-[#06C755] text-white text-xs font-extrabold shadow">บันทึกเรต & ส่วนต่างเหรียญ</button>
        {rateHistory.length > 0 && (
          <div className="space-y-1 pt-2 border-t border-slate-200 text-[11px] text-slate-600">
            {rateHistory.map((item, idx) => (
              <div key={idx} className="p-2 rounded-lg bg-slate-50 border border-slate-100">{item}</div>
            ))}
          </div>
        )}
      </form>
    </GlifeGraphicTemplate>
  );
}