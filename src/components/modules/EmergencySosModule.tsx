'use client';
import React, { useState } from 'react';
import { GlifeSessionUser } from './AuthProfileModule';
import { getAllSixLocationSources } from '@/lib/glife-geo-router';

export default function EmergencySosModule({ user }: { user: GlifeSessionUser }) {
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const handleSos = async () => {
    setSending(true);
    setStatusText('กำลังดึงพิกัด 6 ทวีปและส่งสัญญาณฉุกเฉิน...');
    try {
      const geoBundle = await getAllSixLocationSources();
      if (geoBundle.primary) setCoords({ lat: geoBundle.primary.lat, lng: geoBundle.primary.lng });
      const res = await fetch('/api/modules/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          staffCode: user.staffCode || 'STAFF-001',
          note: note.trim() || `ขอความช่วยเหลือฉุกเฉินจากคุณ ${user.displayName} (${user.contactRef})`,
          lat: geoBundle.primary?.lat ?? null,
          lng: geoBundle.primary?.lng ?? null,
          geoSources: geoBundle.allSources,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) setStatusText(`${data.message} ${geoBundle.primary ? `(พิกัด ${geoBundle.primary.lat}, ${geoBundle.primary.lng})` : ''}`);
    } catch { setStatusText('เกิดข้อผิดพลาด กรุณาโทรหมายเลขฉุกเฉินทันที'); }
    finally { setSending(false); }
  };

  return (
    <div className="max-w-2xl mx-auto rounded-3xl bg-slate-900/95 border border-rose-500/40 p-6 shadow-2xl space-y-4">
      <div>
        <h2 className="text-lg font-bold text-rose-300">🚨 ศูนย์แจ้งเหตุฉุกเฉิน SOS & โรงพยาบาลใกล้เคียง</h2>
        <p className="text-xs text-slate-400">ส่งพิกัด GPS 6 ทวีปเข้าตาราง glife_module_sos_alerts</p>
      </div>
      <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="ระบุเหตุฉุกเฉินสั้นๆ (หรือกดปุ่มแดงด้านล่างได้ทันที)..." className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={sending} onClick={handleSos} className="flex-1 py-3.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold shadow-lg">
          {sending ? 'กำลังส่งพิกัดฉุกเฉิน...' : '🆘 กดส่งสัญญาณ SOS ขอความช่วยเหลือทันที'}
        </button>
        <a href={coords ? `https://google.com{coords.lat},${coords.lng},14z` : 'https://google.com'} target="_blank" rel="noopener noreferrer" className="py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold inline-flex items-center">
          🏥 หาโรงพยาบาลใกล้ฉัน
        </a>
      </div>
      {statusText && <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/40 text-xs text-amber-200 font-semibold">{statusText}</div>}
    </div>
  );
}
