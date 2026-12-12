'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import AuthProfileModule, { GlifeSessionUser } from '@/components/modules/AuthProfileModule';
import MimiCompanionModule from '@/components/modules/MimiCompanionModule';
import HealthScreeningModule from '@/components/modules/HealthScreeningModule';
import HealthVitalsModule from '@/components/modules/HealthVitalsModule';
import EmergencySosModule from '@/components/modules/EmergencySosModule';
import GlobalGuardBanner from '@/components/core/GlobalGuardBanner';

type AppMenu = 'mimi' | 'screening' | 'vitals' | 'sos';

export default function GlifeMainPage() {
  const [user, setUser] = useState<GlifeSessionUser | null>(null);
  const [editing, setEditing] = useState(false);
  const [activeMenu, setActiveMenu] = useState<AppMenu>('mimi');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('glife_active_user');
      if (saved) setUser(JSON.parse(saved));
    } catch {}
    setReady(true);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('glife_active_user');
    setUser(null);
    setEditing(false);
  };

  if (!ready) return null;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-5 flex flex-col justify-between">
      <header className="max-w-2xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 pb-4">
        <div className="flex items-center gap-2">
          <span className="text-xl font-extrabold bg-gradient-to-r from-pink-400 to-indigo-400 bg-clip-text text-transparent">G-LIFE</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-slate-400">Global Care</span>
        </div>

        {user && !editing && (
          <nav className="flex flex-wrap items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button type="button" onClick={() => setActiveMenu('mimi')} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${activeMenu === 'mimi' ? 'bg-pink-600 text-white' : 'text-slate-300'}`}>💖 มีมี่คู่ใจ</button>
            <button type="button" onClick={() => setActiveMenu('screening')} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${activeMenu === 'screening' ? 'bg-emerald-600 text-white' : 'text-slate-300'}`}>🩺 คัดกรอง</button>
            <button type="button" onClick={() => setActiveMenu('vitals')} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${activeMenu === 'vitals' ? 'bg-amber-600 text-slate-950' : 'text-slate-300'}`}>💓 ความดัน/ยา</button>
            <button type="button" onClick={() => setActiveMenu('sos')} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${activeMenu === 'sos' ? 'bg-rose-600 text-white' : 'text-slate-300'}`}>🚨 SOS</button>
          </nav>
        )}

        <Link href="/lab" className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300 font-semibold">
          🛠️ หน้าทดสอบรวม (/lab)
        </Link>
      </header>

      <GlobalGuardBanner />

      <div className="w-full my-auto">
        {!user || editing ? (
          <AuthProfileModule initialUser={editing ? user : null} onSuccess={(u) => { setUser(u); setEditing(false); setActiveMenu('mimi'); }} onCancelEdit={editing ? () => setEditing(false) : undefined} />
        ) : activeMenu === 'mimi' ? (
          <MimiCompanionModule user={user} onEditProfile={() => setEditing(true)} onLogout={handleLogout} />
        ) : activeMenu === 'screening' ? (
          <HealthScreeningModule user={user} />
        ) : activeMenu === 'vitals' ? (
          <HealthVitalsModule user={user} />
        ) : (
          <EmergencySosModule user={user} />
        )}
      </div>

      <footer className="max-w-2xl w-full mx-auto pt-4 text-center text-[11px] text-slate-500">
        G-LIFE Global Healthcare Platform • โครงสร้างโมดูลมาตรฐานสากล & เข้ารหัส AES-256
      </footer>
    </main>
  );
}
