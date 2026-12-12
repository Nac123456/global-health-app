'use client';
import React, { useState } from 'react';

interface PatientProfile360 {
  user: {
    id: string;
    phone_or_ref: string;
    display_name: string | null;
    email: string | null;
    country_name?: string | null;
    province_name?: string | null;
    created_at: string;
  };
  conversations: Array<{
    id: number;
    user_message: string;
    ai_reply: string;
    ai_provider: string;
    gps_1_satellite?: string;
    gps_3_eu_france?: string;
    gps_4_ru_eurasia?: string;
    created_at: string;
  }>;
  securityLogs: Array<{
    id: number;
    menu_visited: string;
    action_category: string;
    threat_level: string;
    attacker_ip: string;
    created_at: string;
  }>;
}

export default function Patient360Explorer() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [profiles, setProfiles] = useState<PatientProfile360[]>([]);
  const [loading, setLoading] = useState(false);
  const [dbPingInfo, setDbPingInfo] = useState<string>('');

  const handlePingDb = async () => {
    setDbPingInfo('กำลังปลุกและเช็กชีพจรฐานข้อมูล...');
    try {
      const res = await fetch('/api/health-ping');
      const data = await res.json();
      if (res.ok && data.ok) {
        setDbPingInfo(`💚 ฐานข้อมูลออนไลน์ปกติ (${data.latencyMs} ms) • สมาชิกทั้งหมด ${data.totalUsers} บัญชี • ไม่หลับแน่นอนค่ะ!`);
      } else {
        setDbPingInfo(`⚠️ แจ้งเตือนฐานข้อมูล: ${data.error || 'เชื่อมต่อช้า'}`);
      }
    } catch {
      setDbPingInfo('❌ ไม่สามารถติดต่อเซิร์ฟเวอร์ได้');
    }
  };

  const handleSearch360 = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/patient-360', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setProfiles(data.profiles || []);
      }
    } catch {}
    finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="ระบบค้นหาประวัติผู้ป่วย 360 องศา และชีพจรฐานข้อมูล"
      className="rounded-xl border border-cyan-500/40 bg-slate-900/95 p-4 space-y-3 shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-cyan-300">
            🧬 ศูนย์ข้อมูลผู้ป่วย 360 องศา (เชื่อมโยง 3 ตารางผ่าน UUID) & ชีพจรฐานข้อมูล
          </h2>
          <p className="text-xs text-slate-300">
            ค้นหาประวัติด้วยเบอร์โทร อีเมล หรือชื่อ • ถอดรหัสอัตโนมัติ • ระบบปลุกฐานข้อมูลไม่ให้หลับ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePingDb}
            className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold shadow"
          >
            💓 เช็กชีพจรฐานข้อมูล (Keep-Alive)
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !open;
              setOpen(next);
              if (next && profiles.length === 0) handleSearch360();
            }}
            className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 text-xs sm:text-sm font-bold shadow"
          >
            {open ? 'ปิดศูนย์ข้อมูล 360°' : '🔎 ค้นหาประวัติเชื่อมโยง 3 ตาราง'}
          </button>
        </div>
      </div>

      {dbPingInfo && (
        <div className="text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 rounded-lg px-3 py-1.5 font-semibold">
          {dbPingInfo}
        </div>
      )}

      {open && (
        <div className="pt-3 border-t border-slate-800 space-y-4">
          <form onSubmit={handleSearch360} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="พิมพ์เบอร์โทร เช่น 0826989197 หรืออีเมล หรือชื่อ (เว้นว่างเพื่อดูทั้งหมด)..."
              className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-slate-950 border border-cyan-500/40 text-xs text-slate-100"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 text-xs font-bold"
            >
              {loading ? 'กำลังดึงข้อมูล 3 ตาราง...' : '🔍 ดึงข้อมูลเชื่อมโยง'}
            </button>
          </form>

          {profiles.length === 0 ? (
            <p className="text-xs text-slate-400">ไม่พบข้อมูลผู้ใช้งานที่ตรงกับคำค้นหาค่ะ</p>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {profiles.map((p) => (
                <div key={p.user.id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                    <div>
                      <span className="text-xs font-bold text-cyan-300">
                        👤 {p.user.display_name || 'ผู้ใช้งาน G-LIFE'} ({p.user.phone_or_ref})
                      </span>
                      <span className="ml-2 text-[11px] text-slate-400">{p.user.email || ''}</span>
                    </div>
                    <span className="text-[10px] font-mono bg-slate-900 px-2 py-0.5 rounded text-amber-300 border border-amber-500/30">
                      UUID: {p.user.id}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1.5">
                      <div className="font-bold text-pink-300">💬 ประวัติคุยกับ AI มีมี่ ({p.conversations.length} รายการล่าสุด):</div>
                      {p.conversations.length === 0 ? (
                        <div className="text-slate-500 text-[11px]">ยังไม่มีประวัติการคุยกับบัญชีนี้</div>
                      ) : (
                        p.conversations.slice(0, 3).map((c) => (
                          <div key={c.id} className="p-2 rounded bg-slate-900 border border-slate-800 space-y-1">
                            <div className="text-emerald-300 font-semibold">ถาม: {c.user_message}</div>
                            <div className="text-slate-200">ตอบ: {c.ai_reply}</div>
                            <div className="text-[10px] text-slate-400">
                              สมอง: {c.ai_provider} | EU: {c.gps_3_eu_france || '-'}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="font-bold text-amber-300">🛡️ บันทึกความปลอดภัยถาวร ({p.securityLogs.length} รายการล่าสุด):</div>
                      {p.securityLogs.length === 0 ? (
                        <div className="text-slate-500 text-[11px]">ยังไม่มีบันทึกความปลอดภัย</div>
                      ) : (
                        p.securityLogs.slice(0, 4).map((s) => (
                          <div key={s.id} className="p-2 rounded bg-slate-900 border border-slate-800 flex justify-between gap-2 text-[11px]">
                            <span className="text-slate-300">{s.menu_visited}</span>
                            <span className={s.threat_level === 'NORMAL' ? 'text-emerald-400' : 'text-rose-400'}>
                              [{s.threat_level}] {s.attacker_ip}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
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
