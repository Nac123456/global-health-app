'use client';
import React, { useState, useEffect } from 'react';
import AuthProfileModule, { GlifeSessionUser } from '@/components/modules/AuthProfileModule';
import MimiCompanionModule from '@/components/modules/MimiCompanionModule';
import HealthScreeningModule from '@/components/modules/HealthScreeningModule';
import HealthVitalsModule from '@/components/modules/HealthVitalsModule';
import GlobalCloudWalletModule from '@/components/modules/GlobalCloudWalletModule';
import EmergencySosModule from '@/components/modules/EmergencySosModule';
import GlobalGuardBanner from '@/components/core/GlobalGuardBanner';
import { TemplateNavTab } from '@/components/core/GlifeModuleTemplate';
import { GLOBAL_LANGUAGES, GlifeLangCode, detectAutoLanguage, tGlobal } from '@/lib/glife-i18n';

type AppMenu = 'mimi' | 'screening' | 'vitals' | 'wallet' | 'sos';

export default function GlifeMainPage() {
  const [user, setUser] = useState<GlifeSessionUser | null>(null);
  const [editing, setEditing] = useState(false);
  const [activeMenu, setActiveMenu] = useState<AppMenu>('mimi');
  const [lang, setLang] = useState<GlifeLangCode>('th');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem('glife_active_user');
      if (savedUser) setUser(JSON.parse(savedUser));
      const savedLang = localStorage.getItem('glife_global_lang') as GlifeLangCode | null;
      if (savedLang && GLOBAL_LANGUAGES.some((l) => l.code === savedLang)) {
        setLang(savedLang);
      } else {
        setLang(detectAutoLanguage());
      }
    } catch {}
    setReady(true);
  }, []);

  const handleChangeLang = (nextLang: GlifeLangCode) => {
    setLang(nextLang);
    try {
      localStorage.setItem('glife_global_lang', nextLang);
    } catch {}
  };

  const handleLogout = () => {
    localStorage.removeItem('glife_active_user');
    setUser(null);
    setEditing(false);
  };

  if (!ready) return null;

  const menuTabs: TemplateNavTab[] = [
    { id: 'mimi', label: tGlobal(lang, 'menuMimi'), active: activeMenu === 'mimi', onClick: () => setActiveMenu('mimi') },
    { id: 'screening', label: tGlobal(lang, 'menuScreen'), active: activeMenu === 'screening', onClick: () => setActiveMenu('screening') },
    { id: 'vitals', label: tGlobal(lang, 'menuVitals'), active: activeMenu === 'vitals', onClick: () => setActiveMenu('vitals') },
    { id: 'wallet', label: tGlobal(lang, 'menuWallet'), active: activeMenu === 'wallet', onClick: () => setActiveMenu('wallet') },
    { id: 'sos', label: tGlobal(lang, 'menuSos'), active: activeMenu === 'sos', onClick: () => setActiveMenu('sos') },
  ];

  return (
    <main dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-950 text-slate-100 px-3 py-4 flex flex-col justify-between">
      <header className="max-w-xl w-full mx-auto flex items-center justify-between pb-3">
        <span className="text-lg font-extrabold bg-gradient-to-r from-pink-400 to-indigo-400 bg-clip-text text-transparent">
          G-LIFE
        </span>

        <select
          value={lang}
          onChange={(e) => handleChangeLang(e.target.value as GlifeLangCode)}
          aria-label="เลือกภาษาทั่วโลก"
          className="px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700 text-xs text-slate-200 font-semibold focus:outline-none"
        >
          {GLOBAL_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.flag} {l.label} ({l.currency})
            </option>
          ))}
        </select>
      </header>

      <GlobalGuardBanner />

      <div className="w-full my-auto">
        {!user || editing ? (
          <AuthProfileModule
            initialUser={editing ? user : null}
            onSuccess={(u) => {
              setUser(u);
              setEditing(false);
              setActiveMenu('mimi');
            }}
            onCancelEdit={editing ? () => setEditing(false) : undefined}
          />
        ) : activeMenu === 'mimi' ? (
          <MimiCompanionModule
            user={user}
            tabs={menuTabs}
            onEditProfile={() => setEditing(true)}
            onLogout={handleLogout}
          />
        ) : activeMenu === 'screening' ? (
          <div className="space-y-2">
            <div className="max-w-xl mx-auto flex gap-1.5 overflow-x-auto pb-1">
              {menuTabs.map((t) => (
                <button key={t.id} type="button" onClick={t.onClick} className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${t.active ? 'bg-pink-600 text-white' : 'bg-slate-900 text-slate-300'}`}>
                  {t.label}
                </button>
              ))}
            </div>
            <HealthScreeningModule user={user} />
          </div>
        ) : activeMenu === 'vitals' ? (
          <div className="space-y-2">
            <div className="max-w-xl mx-auto flex gap-1.5 overflow-x-auto pb-1">
              {menuTabs.map((t) => (
                <button key={t.id} type="button" onClick={t.onClick} className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${t.active ? 'bg-pink-600 text-white' : 'bg-slate-900 text-slate-300'}`}>
                  {t.label}
                </button>
              ))}
            </div>
            <HealthVitalsModule user={user} />
          </div>
        ) : activeMenu === 'wallet' ? (
          <div className="space-y-2">
            <div className="max-w-xl mx-auto flex gap-1.5 overflow-x-auto pb-1">
              {menuTabs.map((t) => (
                <button key={t.id} type="button" onClick={t.onClick} className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${t.active ? 'bg-pink-600 text-white' : 'bg-slate-900 text-slate-300'}`}>
                  {t.label}
                </button>
              ))}
            </div>
            <GlobalCloudWalletModule user={user} lang={lang} />
          </div>
        ) : (
          <div className="space-y-2">
            <div className="max-w-xl mx-auto flex gap-1.5 overflow-x-auto pb-1">
              {menuTabs.map((t) => (
                <button key={t.id} type="button" onClick={t.onClick} className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${t.active ? 'bg-pink-600 text-white' : 'bg-slate-900 text-slate-300'}`}>
                  {t.label}
                </button>
              ))}
            </div>
            <EmergencySosModule user={user} />
          </div>
        )}
      </div>

      <footer className="max-w-xl w-full mx-auto pt-3 text-center">
        <span className="text-[11px] font-medium text-slate-500">G-LIFE Global Healthcare</span>
      </footer>
    </main>
  );
}