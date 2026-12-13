'use client';

import React, { useEffect, useState } from 'react';
import GlifeGraphicTemplate, { type GlifeTemplateMeta } from '@/components/core/GlifeGraphicTemplate';
import AuthProfileModule, { type GlifeSessionUser } from '@/components/modules/AuthProfileModule';
import MimiCompanionModule from '@/components/modules/MimiCompanionModule';
import GlobalCloudWalletModule from '@/components/modules/GlobalCloudWalletModule';

const GLIFE_USER_STORAGE_KEY = 'glife_logged_in_user_v1';

function loadSavedUser(): GlifeSessionUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GLIFE_USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as GlifeSessionUser) : null;
  } catch {
    return null;
  }
}

function saveUserSession(u: GlifeSessionUser | null) {
  if (typeof window === 'undefined') return;
  try {
    if (u) {
      window.localStorage.setItem(GLIFE_USER_STORAGE_KEY, JSON.stringify(u));
    } else {
      window.localStorage.removeItem(GLIFE_USER_STORAGE_KEY);
    }
  } catch {}
}

function getUserDisplayLabel(u: GlifeSessionUser): string {
  const anyUser = u as unknown as Record<string, unknown>;
  const candidates = [
    anyUser.displayName,
    anyUser.fullName,
    anyUser.username,
    anyUser.userName,
    anyUser.nickname,
    anyUser.memberId,
    anyUser.id,
  ];
  for (const val of candidates) {
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return 'สมาชิก G-LIFE';
}

export default function HomePage() {
  const [user, setUser] = useState<GlifeSessionUser | null>(null);
  const [editing, setEditing] = useState<boolean>(false);
  const [activeView, setActiveView] = useState<'mimi' | 'wallet'>('mimi');
  const [hydrated, setHydrated] = useState<boolean>(false);

  useEffect(() => {
    const saved = loadSavedUser();
    if (saved) {
      setUser(saved);
      setActiveView('mimi');
    }
    setHydrated(true);
  }, []);

  const handleAuthSuccess = (loggedInUser: GlifeSessionUser) => {
    saveUserSession(loggedInUser);
    setUser(loggedInUser);
    setEditing(false);
    setActiveView('mimi');
  };

  const handleLogout = () => {
    saveUserSession(null);
    setUser(null);
    setEditing(false);
    setActiveView('mimi');
  };

  if (!hydrated) {
    return null;
  }

  const templateMeta = {
    moduleId: user ? `GLIFE-${activeView.toUpperCase()}` : 'GLIFE-AUTH',
    moduleName: user
      ? activeView === 'wallet'
        ? 'Global Cloud Wallet'
        : 'Mimi Companion'
      : 'G-LIFE Member & OTP',
    title: 'G-LIFE',
    subtitle: user ? `ผู้ใช้งาน: ${getUserDisplayLabel(user)}` : 'Global Healthcare & AI Companion',
  } as GlifeTemplateMeta;

  return (
    <GlifeGraphicTemplate meta={templateMeta}>
      {!user || editing ? (
        <AuthProfileModule
          initialUser={user}
          onSuccess={handleAuthSuccess}
          onCancelEdit={() => {
            setEditing(false);
            if (user) setActiveView('mimi');
          }}
          onBackToMimi={() => {
            setEditing(false);
            if (user) setActiveView('mimi');
          }}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div className="text-sm font-medium text-slate-700">
              ผู้ใช้งาน: <span className="font-bold text-emerald-700">{getUserDisplayLabel(user)}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveView('mimi')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  activeView === 'mimi'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                มีมี่ (Mimi)
              </button>
              <button
                type="button"
                onClick={() => setActiveView('wallet')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  activeView === 'wallet'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                กระเป๋า (Wallet)
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                ออกจากระบบ
              </button>
            </div>
          </div>

          {activeView === 'wallet' ? (
            <GlobalCloudWalletModule user={user} />
          ) : (
            <MimiCompanionModule user={user} />
          )}
        </div>
      )}
    </GlifeGraphicTemplate>
  );
}