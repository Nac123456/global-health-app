'use client';
import React, { useState } from 'react';
import { getMultiSourceLocation } from '@/lib/glife-geo-router';

interface EmergencyProps {
  onTriggerSos?: (note: string, lat?: number, lng?: number) => void;
}

const GLOBAL_EMERGENCY_NUMBERS = [
  { flag: '🇹🇭', country: 'ไทย (Thailand)', medical: '1669', police: '191' },
  { flag: '🇱🇦', country: 'ลาว (Laos)', medical: '1195', police: '1191' },
  { flag: '🇺🇸', country: 'สหรัฐฯ / แคนาดา', medical: 'emergency services', police: 'emergency services' },
  { flag: '🇪🇺', country: 'ยุโรป / สากล (EU)', medical: '112', police: '112' },
  { flag: '🇯🇵', country: 'ญี่ปุ่น (Japan)', medical: '119', police: '110' },
  { flag: '🇬🇧', country: 'สหราชอาณาจักร (UK)', medical: '999', police: '999' },
];

export default function GlobalEmergencyHub({ onTriggerSos }: EmergencyProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locStatus, setLocStatus] = useState('');
  const [finding, setFinding] = useState(false);
  const [emergencyNote, setEmergencyNote] = useState('');

  const handleGetLocation = async () => {
    setFinding(true);
    setLocStatus('กำลังค้นหาพิกัดจากดาวเทียม GPS และเครือข่ายสำรอง 6 ค่าย...');
    const result = await getMultiSourceLocation();
    setFinding(false);

    if (result) {
      setCoords({ lat: result.lat, lng: result.lng });
      const areaText = result.city || result.country ? ` (${[result.city, result.country].filter(Boolean).join(', ')})` : '';
      setLocStatus(`📍 พบพิกัดแล้ว: ${result.lat}, ${result.lng}${areaText} | แหล่งสัญญาณ: ${result.source} [${result.accuracyLabel}]`);
    } else {
      setLocStatus('❌ ไม่สามารถดึงพิกัดได้จากทั้ง 6 แหล่ง กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตค่ะ');
    }
  };

  const handleSendEmergency = async () => {
    let activeCoords = coords;
    if (!activeCoords) {
      const autoLoc = await getMultiSourceLocation();
      if (autoLoc) {
        activeCoords = { lat: autoLoc.lat, lng: autoLoc.lng };
        setCoords(activeCoords);
      }
    }
    const noteText = emergencyNote.trim() || 'ขอความช่วยเหลือฉุกเฉินเร่งด่วนผ่านศูนย์ SOS G-LIFE';
    if (onTriggerSos) {
      onTriggerSos(noteText, activeCoords?.lat, activeCoords?.lng);
    }
    setLocStatus(
      `🚨 ส่งสัญญาณแจ้งเหตุฉุกเฉิน SOS เรียบร้อยแล้วค่ะ! ${activeCoords ? `(พิกัด ${activeCoords.lat}, ${activeCoords.lng})` : ''}`
    );
  };

  const mapHospitalUrl = coords
    ? `https://google.com{coords.lat},${coords.lng},14z`
    : 'https://google.com';

  return (
    <section
      aria-label="ศูนย์ช่วยเหลือฉุกเฉิน SOS และโรงพยาบาลทั่วโลก"
      className="rounded-xl border border-rose-500/40 bg-slate-900/95 p-4 space-y-3 shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-rose-300">
            🚨 ศูนย์ช่วยเหลือฉุกเฉิน SOS & โรงพยาบาลใกล้เคียงทั่วโลก
          </h2>
          <p className="text-xs text-slate-300">
            ระบบพิกัดสำรอง 6 ชั้น (ดาวเทียม GPS + 5 เครือข่ายสากล) • ค้นหาโรงพยาบาลที่ใกล้ที่สุด
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-bold shadow"
        >
          {open ? 'ปิดแผงฉุกเฉิน SOS' : '🆘 เปิดศูนย์ฉุกเฉิน / หาโรงพยาบาล'}
        </button>
      </div>

      {open && (
        <div className="pt-3 border-t border-slate-800 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-950 border border-rose-500/30 space-y-2.5">
              <div className="text-xs font-bold text-rose-300">1. แจ้งเหตุฉุกเฉินเร่งด่วนพร้อมพิกัดสำรอง 6 ชั้น</div>
              <input
                type="text"
                value={emergencyNote}
                onChange={(e) => setEmergencyNote(e.target.value)}
                placeholder="ระบุอาการเร่งด่วน เช่น แน่นหน้าอก, อุบัติเหตุ, หายใจลำบาก..."
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={finding}
                  onClick={handleGetLocation}
                  className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  {finding ? 'กำลังค้นหาพิกัด 6 ชั้น...' : '📍 ดึงพิกัดสำรอง 6 ค่าย'}
                </button>
                <button
                  type="button"
                  onClick={handleSendEmergency}
                  className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow"
                >
                  🚨 ส่งสัญญาณ SOS ทันที
                </button>
                <a
                  href={mapHospitalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center"
                >
                  🏥 เปิดแผนที่โรงพยาบาลใกล้ฉัน
                </a>
              </div>
              {locStatus && (
                <div role="status" className="text-xs text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg px-3 py-1.5">
                  {locStatus}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="text-xs font-bold text-slate-200">2. เบอร์โทรฉุกเฉินทางการแพทย์ทั่วโลก (กดโทรออกได้ทันที)</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {GLOBAL_EMERGENCY_NUMBERS.map((item) => (
                  <a
                    key={item.country}
                    href={`tel:${item.medical}`}
                    className="p-2 rounded-lg bg-slate-900 hover:bg-rose-950/40 border border-slate-800 flex items-center justify-between text-xs transition"
                  >
                    <span className="text-slate-200">{item.flag} {item.country}</span>
                    <span className="font-bold text-rose-400">📞 {item.medical}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
