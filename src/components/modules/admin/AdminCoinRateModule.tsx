'use client';
import React, { useCallback, useEffect, useState } from 'react';
import GlifeGraphicTemplate from '../../core/GlifeGraphicTemplate';
import { supabase } from '@/lib/supabase';

interface ExchangeRateRow {
  id: number;
  coin_code: string;
  fiat_currency: string;
  coin_per_fiat: number;
  fiat_per_coin: number;
  is_active: boolean;
  recorded_gps: string | null;
  created_at: string;
}

interface CoinTxAuditRow {
  id: number;
  user_id: string | null;
  tx_type: string;
  coin_amount: number;
  fiat_amount: number | null;
  fiat_currency: string | null;
  approval_status: string | null;
  created_at: string;
}

export default function AdminCoinRateModule() {
  const [rateInput, setRateInput] = useState<string>('1');
  const [spreadInput, setSpreadInput] = useState<string>('0');
  const [rateReason, setRateReason] = useState<string>('ปรับเรตมาตรฐานระบบเหรียญ G-LIFE');
  const [savedNote, setSavedNote] = useState<string>('พร้อมกำหนดเรตเหรียญและตรวจรายการจากฐานข้อมูล');
  const [ratesList, setRatesList] = useState<ExchangeRateRow[]>([]);
  const [recentTxs, setRecentTxs] = useState<CoinTxAuditRow[]>([]);
  const [saving, setSaving] = useState<boolean>(false);

  const rateNum = Number(rateInput) || 0;
  const spreadNum = Number(spreadInput) || 0;
  const fiatPerCoin = Number((rateNum * (1 + spreadNum / 100)).toFixed(4));
  const coinPerFiat = fiatPerCoin > 0 ? Number((1 / fiatPerCoin).toFixed(4)) : 1;

  const loadRatesAndTxs = useCallback(async () => {
    try {
      const { data: ratesData } = await supabase
        .from('glife_coin_exchange_rates')
        .select('id, coin_code, fiat_currency, coin_per_fiat, fiat_per_coin, is_active, recorded_gps, created_at')
        .order('id', { ascending: false })
        .limit(10);

      if (Array.isArray(ratesData)) {
        setRatesList(ratesData as ExchangeRateRow[]);
        const activeRow = ratesData.find((r) => r.is_active) as ExchangeRateRow | undefined;
        if (activeRow) {
          setRateInput(String(Number(activeRow.fiat_per_coin)));
        }
      }

      const { data: txData } = await supabase
        .from('glife_coin_transactions')
        .select('id, user_id, tx_type, coin_amount, fiat_amount, fiat_currency, approval_status, created_at')
        .order('id', { ascending: false })
        .limit(10);

      if (Array.isArray(txData)) {
        setRecentTxs(txData as CoinTxAuditRow[]);
      }
    } catch {
      setSavedNote('โหลดข้อมูลอัตราแลกเปลี่ยนจากฐานข้อมูลไม่สำเร็จ');
    }
  }, []);

  useEffect(() => {
    loadRatesAndTxs();
  }, [loadRatesAndTxs]);

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rateNum <= 0 || fiatPerCoin <= 0) {
      setSavedNote('กรุณาระบุเรตตั้งต้นให้มากกว่า 0 บาทค่ะ');
      return;
    }

    setSaving(true);
    try {
      await supabase
        .from('glife_coin_exchange_rates')
        .update({ is_active: false })
        .eq('coin_code', 'GLIFE_COIN')
        .eq('fiat_currency', 'THB')
        .eq('is_active', true);

      const { error } = await supabase.from('glife_coin_exchange_rates').insert({
        coin_code: 'GLIFE_COIN',
        fiat_currency: 'THB',
        coin_per_fiat: coinPerFiat,
        fiat_per_coin: fiatPerCoin,
        effective_from: new Date().toISOString(),
        is_active: true,
        recorded_gps: '15.228600, 104.856400',
      });

      if (error) {
        setSavedNote(`บันทึกลงฐานข้อมูลไม่สำเร็จ: ${error.message}`);
        return;
      }

      if (typeof window !== 'undefined') {
        window.localStorage.setItem('glife_coin_rate_v1', String(fiatPerCoin));
      }

      setSavedNote(
        `บันทึกเรตสุทธิ ${fiatPerCoin} บาท/เหรียญ (1 บาท = ${coinPerFiat} เหรียญ) ลงฐานข้อมูลเรียบร้อย (${rateReason.trim() || 'ปรับเรต'})`
      );
      await loadRatesAndTxs();
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlifeGraphicTemplate
      compactHeader
      title="ตั้งค่าเรตเหรียญ & สเปรด (Admin)"
      subtitle="กำหนดอัตราแลกเปลี่ยน G-LIFE Coins และตรวจรายการเติม/โอนเหรียญในระบบ"
      meta={{
        moduleId: 'ADMIN-COIN-RATE',
        moduleName: 'AdminCoinRateModule',
        userId: 'ADMIN-GLIFE',
        staffId: 'STAFF-ADMIN',
        areaScope: 'GLOBAL',
        approvalStatus: 'ACTIVE',
        cartoonGuardToken: 'GLIFE_CARTOON_GUARD_V1',
      }}
    >
      <form onSubmit={handleSaveRate} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">เรตตั้งต้น (บาท / เหรียญ)</label>
            <input
              type="number"
              step="0.01"
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">สเปรด / ค่าธรรมเนียม (%)</label>
            <input
              type="number"
              step="0.1"
              value={spreadInput}
              onChange={(e) => setSpreadInput(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['0.5', '1', '2', '5', '10'].map((br) => (
            <button
              key={br}
              type="button"
              onClick={() => setRateInput(br)}
              className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700"
            >
              เรตตั้งต้น {br} บ.
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['0', '5', '10', '15', '20'].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpreadInput(sp)}
              className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800"
            >
              สเปรด {sp}%
            </button>
          ))}
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">หมายเหตุการปรับเรต</label>
          <input
            type="text"
            value={rateReason}
            onChange={(e) => setRateReason(e.target.value)}
            placeholder="หมายเหตุการปรับเรต"
            className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
          />
        </div>

        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-emerald-900">
            เรตสุทธิ: {fiatPerCoin} บาท / 1 เหรียญ (1 บาท = {coinPerFiat} เหรียญ)
          </span>
          <span className="text-[11px] text-emerald-700">{savedNote}</span>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full h-10 rounded-full bg-[#06C755] text-white text-xs font-extrabold shadow disabled:opacity-50"
        >
          {saving ? 'กำลังบันทึกลงฐานข้อมูล...' : 'บันทึกเรตลงฐานข้อมูล G-LIFE'}
        </button>

        {ratesList.length > 0 && (
          <div className="space-y-1 pt-2 border-t border-slate-200 text-[11px] text-slate-600">
            <div className="font-bold text-slate-700">ประวัติอัตราแลกเปลี่ยนในฐานข้อมูล</div>
            {ratesList.map((r) => (
              <div key={r.id} className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span>
                  #{r.id} {r.coin_code}/{r.fiat_currency} • {Number(r.fiat_per_coin)} บาท/เหรียญ (1 บาท = {Number(r.coin_per_fiat)} เหรียญ)
                </span>
                <span className={r.is_active ? 'font-bold text-emerald-700' : 'text-slate-400'}>
                  {r.is_active ? 'ACTIVE' : 'INACTIVE'}
                </span>
              </div>
            ))}
          </div>
        )}

        {recentTxs.length > 0 && (
          <div className="space-y-1 pt-2 border-t border-slate-200 text-[11px] text-slate-600">
            <div className="font-bold text-slate-700">รายการเติม/โอน/ใช้เหรียญล่าสุดในระบบ</div>
            {recentTxs.map((tx) => (
              <div key={tx.id} className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span>
                  #{tx.id} {tx.tx_type} • {Number(tx.coin_amount).toLocaleString()} Coins
                  {Number(tx.fiat_amount || 0) > 0 ? ` (${Number(tx.fiat_amount).toLocaleString()} ${tx.fiat_currency || 'THB'})` : ''}
                </span>
                <span className="text-slate-500">{tx.approval_status || 'APPROVED'}</span>
              </div>
            ))}
          </div>
        )}
      </form>
    </GlifeGraphicTemplate>
  );
}
