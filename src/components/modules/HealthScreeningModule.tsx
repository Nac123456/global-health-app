'use client';
import React, { useState } from 'react';
import { GlifeSessionUser } from './AuthProfileModule';
import { getAllSixLocationSources } from '@/lib/glife-geo-router';

export default function HealthScreeningModule({ user }: { user: GlifeSessionUser }) {
  const [symptoms, setSymptoms] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ severity: string; assessment: string; provider: string } | null>(null);

  const handleScreen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!symptoms.trim()) return;
    setLoading(true);
    try {
      const geoBundle = await getAllSixLocationSources();
      const res = await fetch('/api/modules/screening', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, staffCode: user.staffCode || 'STAFF-001', symptoms, geoSources: geoBundle.allSources }),
      });
      const data = await res.json();
      if (res.ok && data.ok) setResult(data);
    } catch {}
    finally { setLoading(false); }
  };

  return (
    <div className="max-w-2xl mx-auto rounded-3xl bg-slate-900/95 border border-emerald-500/30 p-6 shadow-2xl space-y-4">
      <div>
        <h2 className="text-lg font-bold text-emerald-300">🩺 คัดกรองอาการป่วยเบื้องต้น ({user.displayName})</h2>
        <p className="text-xs text-slate-400">เข้ารหัสข้อมูลอาการและบันทึกลงตาราง glife_module_screenings</p>
      </div>
      <form onSubmit={handleScreen} className="space-y-3">
        <textarea rows={3} required value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="ระบุอาการที่รู้สึก เช่น มีไข้ ปวดหัว ไอ เจ็บคอ..." className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:border-emerald-500 focus:outline-none" />
        <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow">
          {loading ? 'กำลังวิเคราะห์อาการ...' : '🔍 วิเคราะห์อาการและบันทึกประวัติ'}
        </button>
      </form>
      {result && (
        <div className={`p-4 rounded-2xl border space-y-2 ${result.severity === 'RED' ? 'bg-rose-950/50 border-rose-500 text-rose-200' : 'bg-slate-950 border-emerald-500/40 text-slate-100'}`}>
          <div className="text-xs font-bold">ระดับความเร่งด่วน: {result.severity === 'RED' ? '🚨 ฉุกเฉินเร่งด่วน' : '✅ อาการทั่วไป'}</div>
          <div className="text-sm whitespace-pre-wrap leading-relaxed">{result.assessment}</div>
          <div className="text-[10px] text-slate-400">วิเคราะห์โดย: {result.provider}</div>
        </div>
      )}
    </div>
  );
}
