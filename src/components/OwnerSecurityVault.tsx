'use client';
import React, { useState } from 'react';

interface SecurityLogRow {
  id: number;
  staff_or_actor: string;
  menu_visited: string;
  action_category: string;
  threat_level: string;
  attacker_ip: string;
  decrypted_vault: string | null;
  ai_response_snapshot: string;
  gps_1_satellite?: string;
  gps_2_network?: string;
  gps_3_eu_france?: string;
  gps_4_ru_eurasia?: string;
  gps_5_us_global?: string;
  gps_6_apac_global?: string;
  created_at: string;
}

export default function OwnerSecurityVault() {
  const [open, setOpen] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [logs, setLogs] = useState<SecurityLogRow[]>([]);
  const [aiReport, setAiReport] = useState('');
  const [aiProvider, setAiProvider] = useState('');
  const [loadingVault, setLoadingVault] = useState(false);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) return;
    setLoadingVault(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/security/vault-inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setLogs(data.logs || []);
      } else {
        setErrorMsg(data.error || 'รหัสผ่านไม่ถูกต้อง');
        setLogs([]);
      }
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ความปลอดภัยได้');
    } finally {
      setLoadingVault(false);
    }
  };

  const handleRunAiSecurityAudit = async () => {
    setLoadingAudit(true);
    setAiReport('');
    try {
      const res = await fetch('/api/security/ai-audit', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.ok) {
        setAiReport(data.report);
        setAiProvider(data.provider || 'AI Guardian');
      } else {
        setErrorMsg(data.error || 'AI ตรวจสอบไม่สำเร็จ');
      }
    } catch {
      setErrorMsg('เชื่อมต่อ AI ผู้พิทักษ์ไม่สำเร็จ');
    } finally {
      setLoadingAudit(false);
    }
  };

  return (
    <section
      aria-label="ตู้นิรภัยเข้ารหัสข้อมูลและระบบป้องกันการเจาะระบบ"
      className="rounded-xl border border-amber-500/40 bg-slate-900/95 p-4 space-y-3 shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-amber-300">
            🔐 ตู้นิรภัยเข้ารหัสข้อมูล (เฉพาะพี่ก้อง & พี่ญาสิณี) + AI ผู้พิทักษ์ช่องโหว่
          </h2>
          <p className="text-xs text-slate-300">
            เข้ารหัส AES-256-GCM ก่อนลงฐานข้อมูล • บันทึกถาวรห้ามลบ 100% • ตรวจจับแฮกเกอร์และพิกัด 6 ทวีป
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 text-xs sm:text-sm font-bold shadow"
        >
          {open ? 'ปิดตู้นิรภัย' : '🔑 เปิดตู้นิรภัยผู้บริหาร'}
        </button>
      </div>

      {open && (
        <div className="pt-3 border-t border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <form onSubmit={handleUnlockVault} className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="ใส่รหัสลับเจ้าของระบบ..."
                className="px-3 py-2 rounded-lg bg-slate-950 border border-amber-500/40 text-xs text-amber-200 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loadingVault}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                {loadingVault ? 'กำลังถอดรหัส...' : '🔓 ถอดรหัสอ่านบันทึกทั้งหมด'}
              </button>
            </form>

            <button
              type="button"
              disabled={loadingAudit}
              onClick={handleRunAiSecurityAudit}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow"
            >
              {loadingAudit ? 'AI กำลังสแกนช่องโหว่...' : '🛡️ สั่ง AI สแกนช่องโหว่และเตือนภัย'}
            </button>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-500/40 text-xs text-rose-300 font-semibold">
              {errorMsg}
            </div>
          )}

          {aiReport && (
            <div className="p-3.5 rounded-xl bg-indigo-950/40 border border-indigo-500/40 space-y-1.5">
              <div className="text-xs font-bold text-indigo-300">🛡️ รายงานวิเคราะห์ช่องโหว่จาก AI ({aiProvider}):</div>
              <div className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">{aiReport}</div>
            </div>
          )}

          {logs.length > 0 && (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              <div className="text-xs font-bold text-emerald-300">
                📜 บันทึกความปลอดภัยถาวร (ถอดรหัสสำเร็จ {logs.length} รายการล่าสุด):
              </div>
              {logs.map((row) => (
                <div
                  key={row.id}
                  className={`p-3 rounded-lg border text-xs space-y-1 ${
                    row.threat_level === 'NORMAL'
                      ? 'bg-slate-950 border-slate-800'
                      : 'bg-rose-950/30 border-rose-500/50'
                  }`}
                >
                  <div className="flex flex-wrap justify-between gap-2 font-bold">
                    <span className="text-amber-300">
                      #{row.id} | ผู้ใช้งาน: {row.staff_or_actor} | เมนู: {row.menu_visited}
                    </span>
                    <span className={row.threat_level === 'NORMAL' ? 'text-emerald-400' : 'text-rose-400'}>
                      [{row.threat_level}] IP: {row.attacker_ip}
                    </span>
                  </div>
                  {row.decrypted_vault ? (
                    <div className="p-2 rounded bg-emerald-950/40 border border-emerald-500/30 text-emerald-200 font-mono text-[11px] break-all">
                      🔓 ข้อมูลที่ถอดรหัสแล้ว: {row.decrypted_vault}
                    </div>
                  ) : (
                    <div className="text-slate-300">รายละเอียด: {row.ai_response_snapshot}</div>
                  )}
                  <div className="text-[10px] text-slate-400 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1 pt-1">
                    <span>1.Sat: {row.gps_1_satellite || '-'}</span>
                    <span>2.Net: {row.gps_2_network || '-'}</span>
                    <span>3.EU: {row.gps_3_eu_france || '-'}</span>
                    <span>4.RU: {row.gps_4_ru_eurasia || '-'}</span>
                    <span>5.US: {row.gps_5_us_global || '-'}</span>
                    <span>6.APAC: {row.gps_6_apac_global || '-'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
