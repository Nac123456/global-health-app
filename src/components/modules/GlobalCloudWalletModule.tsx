'use client';
import React, { useState } from 'react';
import type { GlifeSessionUser } from './AuthProfileModule';

interface GlobalCloudWalletModuleProps {
  user: GlifeSessionUser;
  lang?: string;
}

export default function GlobalCloudWalletModule({ user, lang = 'th' }: GlobalCloudWalletModuleProps) {
  const [balance, setBalance] = useState<number>(100);
  const [amountInput, setAmountInput] = useState<string>('10');
  const [statusMsg, setStatusMsg] = useState<string>('พร้อมใช้งาน Global Cloud Wallet');

  const handleAdjust = (delta: number) => {
    const val = Math.max(0, Number(amountInput) || 0);
    if (val <= 0) return;
    setBalance((prev) => {
      const next = delta > 0 ? prev + val : Math.max(0, prev - val);
      return Number(next.toFixed(2));
    });
    setStatusMsg(delta > 0 ? `รับเหรียญเพิ่ม +${val} เหรียญ` : `โอน/ใช้เหรียญ -${val} เหรียญ`);
  };

  return (
    <div className="max-w-2xl mx-auto p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-800">Global Cloud Wallet</h2>
          <p className="text-xs text-slate-500">
            ผู้ใช้งาน: {user?.displayName || 'สมาชิก'} ({user?.relationRole || 'user'}) • ภาษา: {lang.toUpperCase()}
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold text-sm">
          {balance.toLocaleString()} Coins
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          min="1"
          step="1"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          className="h-10 w-32 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
        />
        <button
          type="button"
          onClick={() => handleAdjust(1)}
          className="h-10 px-4 rounded-full bg-[#06C755] text-white text-xs font-extrabold"
        >
          + เติมเหรียญ
        </button>
        <button
          type="button"
          onClick={() => handleAdjust(-1)}
          className="h-10 px-4 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200"
        >
          - โอน/หักเหรียญ
        </button>
      </div>

      <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
        {statusMsg}
      </div>
    </div>
  );
}