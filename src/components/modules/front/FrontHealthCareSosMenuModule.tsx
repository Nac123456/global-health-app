'use client';
import React, { useState } from 'react';

interface Props {
  userName: string;
  onLogAction: (detail: string) => void;
}

export default function FrontHealthCareSosMenuModule({ userName, onLogAction }: Props) {
  const [bpSys, setBpSys] = useState<string>('120');
  const [bpDia, setBpDia] = useState<string>('80');
  const [tempC, setTempC] = useState<string>('36.6');
  const [medMorning, setMedMorning] = useState<boolean>(false);
  const [sosBanner, setSosBanner] = useState<string>('');
  const [noteMsg, setNoteMsg] = useState<string>('พร้อมคัดกรองสุขภาพ เตือนยา และ SOS ค่ะ');

  const saveScreening = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = `คัดกรอง ${userName}: ${bpSys}/${bpDia} mmHg • ${tempC} °C`;
    setNoteMsg(txt);
    onLogAction(txt);
  };

  const triggerSos = () => {
    const txt = `SOS ฉุกเฉินของ ${userName}: ส่งสัญญาณขอความช่วยเหลือและบันทึก Log แล้วค่ะ`;
    setSosBanner(txt);
    setNoteMsg(txt);
    onLogAction(`SOS_EMERGENCY: ${txt}`);
  };

  return (
    <div className="space-y-4">
      {sosBanner && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs font-extrabold text-rose-900">
          {sosBanner}
        </div>
      )}

      <form onSubmit={saveScreening} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
        <div className="text-sm font-extrabold text-slate-900">คัดกรองสุขภาพเบื้องต้น</div>
        <div className="grid grid-cols-3 gap-2">
          <input
            type="text"
            value={bpSys}
            onChange={(e) => setBpSys(e.target.value)}
            placeholder="ความดันบน"
            className="min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
          />
          <input
            type="text"
            value={bpDia}
            onChange={(e) => setBpDia(e.target.value)}
            placeholder="ความดันล่าง"
            className="min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
          />
          <input
            type="text"
            value={tempC}
            onChange={(e) => setTempC(e.target.value)}
            placeholder="อุณหภูมิ °C"
            className="min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
          />
        </div>
        <button type="submit" className="min-h-[42px] px-5 rounded-full bg-[#06C755] text-white text-xs font-extrabold">
          บันทึกผลคัดกรอง
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
        <button
          type="button"
          onClick={() => {
            const next = !medMorning;
            setMedMorning(next);
            const txt = `กินยามื้อเช้า: ${next ? 'ครบแล้ว' : 'ยังไม่ยืนยัน'}`;
            setNoteMsg(txt);
            onLogAction(txt);
          }}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold border ${
            medMorning ? 'bg-emerald-100 border-emerald-400 text-emerald-950' : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          กินยามื้อเช้า: {medMorning ? 'ครบแล้ว' : 'กดยืนยัน'}
        </button>

        <button
          type="button"
          onClick={triggerSos}
          className="min-h-[42px] px-5 rounded-full bg-rose-600 text-white text-xs font-extrabold"
        >
          ขอความช่วยเหลือ SOS
        </button>
      </div>

      <div className="text-xs font-semibold text-emerald-800">{noteMsg}</div>
    </div>
  );
}
