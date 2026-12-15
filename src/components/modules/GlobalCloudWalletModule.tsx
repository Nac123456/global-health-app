'use client';
import React, { useCallback, useEffect, useState } from 'react';
import type { GlifeSessionUser } from './AuthProfileModule';

interface GlobalCloudWalletModuleProps {
  user: GlifeSessionUser;
  lang?: string;
}

interface WalletTxItem {
  id: number | string;
  txType: string;
  coinAmount: number;
  fiatAmount: number;
  fiatCurrency: string;
  detail: string;
  status: string;
  createdAt: string;
}

const QUICK_FIAT_AMOUNTS = [100, 300, 500, 1000];
const BANK_CHANNELS = [
  'K PLUS (กสิกรไทย)',
  'SCB EASY (ไทยพาณิชย์)',
  'Krungthai NEXT (กรุงไทย)',
  'Bangkok Bank (กรุงเทพ)',
  'ttb touch (ทีทีบี)',
  'PromptPay QR (พร้อมเพย์)',
];

export default function GlobalCloudWalletModule({ user, lang = 'th' }: GlobalCloudWalletModuleProps) {
  const [balance, setBalance] = useState<number>(0);
  const [currency, setCurrency] = useState<string>('THB');
  const [coinPerFiat, setCoinPerFiat] = useState<number>(1);
  const [fiatAmount, setFiatAmount] = useState<string>('100');
  const [bankName, setBankName] = useState<string>(BANK_CHANNELS[0]);
  const [bankRefNo, setBankRefNo] = useState<string>('');
  const [recipientUserId, setRecipientUserId] = useState<string>('');
  const [transferCoinAmount, setTransferCoinAmount] = useState<string>('10');
  const [spendCoinAmount, setSpendCoinAmount] = useState<string>('10');
  const [gpsText, setGpsText] = useState<string>('กำลังดึงพิกัด GPS...');
  const [transactions, setTransactions] = useState<WalletTxItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('พร้อมใช้งาน G-LIFE Wallet (เติมเงินจากแอปธนาคารเข้าระบบเหรียญ)');

  const resolvedUserId = String(
    (user as unknown as { id?: string; userId?: string })?.id ||
      (user as unknown as { userId?: string })?.userId ||
      ''
  ).trim();

  const captureGps = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsText(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`);
        },
        () => {
          setGpsText('GPS-UNAVAILABLE');
        },
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      setGpsText('GPS-UNAVAILABLE');
    }
  }, []);

  const loadWallet = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ currency });
      if (resolvedUserId) qs.set('userId', resolvedUserId);
      const res = await fetch(`/api/modules/wallet?${qs.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data?.ok) {
        setBalance(Number(data.balance ?? 0));
        setCurrency(String(data.currency || currency));
        setCoinPerFiat(Number(data.coinPerFiat ?? 1));
        setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      }
    } catch {
      setStatusMsg('ไม่สามารถโหลดยอดกระเป๋าได้ชั่วคราว');
    } finally {
      setLoading(false);
    }
  }, [currency, resolvedUserId]);

  useEffect(() => {
    captureGps();
    loadWallet();
  }, [captureGps, loadWallet]);

  const numericFiat = Math.max(0, Number(fiatAmount) || 0);
  const previewCoins = Number((numericFiat * coinPerFiat).toFixed(2));

  const handleBankTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericFiat <= 0) {
      setStatusMsg('กรุณาเลือกหรือกรอกจำนวนเงินบาทที่โอนจากแอปธนาคาร');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/modules/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'transact',
          userId: resolvedUserId || undefined,
          txType: 'TOPUP',
          fiatAmount: numericFiat,
          fiatCurrency: currency,
          coinAmount: previewCoins,
          bankName,
          bankRefNo: bankRefNo.trim() || `BANK-${Date.now()}`,
          channel: 'BANK_APP_TRANSFER',
          gps: gpsText,
          detail: `เติมเงินจากแอปธนาคาร ${bankName} จำนวน ${numericFiat.toLocaleString()} ${currency} -> +${previewCoins.toLocaleString()} Coins`,
        }),
      });
      const data = await res.json();
      if (!data?.ok) {
        setStatusMsg(data?.error || 'เติมเหรียญไม่สำเร็จ');
        return;
      }
      if (typeof data.newBalance === 'number') {
        setBalance(data.newBalance);
      } else {
        setBalance((prev) => Number((prev + previewCoins).toFixed(2)));
      }
      setBankRefNo('');
      setStatusMsg(`เติมเงินจาก ${bankName} สำเร็จ (+${previewCoins.toLocaleString()} Coins)`);
      await loadWallet();
    } catch {
      setStatusMsg('เกิดข้อผิดพลาดระหว่างบันทึกการเติมเงิน');
    } finally {
      setLoading(false);
    }
  };

  const handleTransferCoins = async () => {
    const coins = Math.max(0, Number(transferCoinAmount) || 0);
    if (!recipientUserId.trim() || coins <= 0) {
      setStatusMsg('กรุณากรอก User ID ผู้รับและจำนวนเหรียญที่ต้องการโอน');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/modules/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'transact',
          userId: resolvedUserId || undefined,
          recipientUserId: recipientUserId.trim(),
          txType: 'TRANSFER',
          coinAmount: coins,
          fiatAmount: 0,
          fiatCurrency: currency,
          channel: 'P2P_TRANSFER',
          gps: gpsText,
          detail: `โอนเหรียญไปยังบัญชี ${recipientUserId.trim()} จำนวน ${coins.toLocaleString()} Coins`,
        }),
      });
      const data = await res.json();
      if (!data?.ok) {
        setStatusMsg(data?.error || 'โอนเหรียญไม่สำเร็จ');
        return;
      }
      if (typeof data.newBalance === 'number') {
        setBalance(data.newBalance);
      }
      setRecipientUserId('');
      setStatusMsg(`โอนเหรียญสำเร็จ (-${coins.toLocaleString()} Coins)`);
      await loadWallet();
    } catch {
      setStatusMsg('เกิดข้อผิดพลาดระหว่างโอนเหรียญ');
    } finally {
      setLoading(false);
    }
  };

  const handleSpendCoins = async () => {
    const coins = Math.max(0, Number(spendCoinAmount) || 0);
    if (coins <= 0) return;
    setLoading(true);
    try {
      const res = await fetch('/api/modules/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'transact',
          userId: resolvedUserId || undefined,
          txType: 'SPEND',
          coinAmount: coins,
          fiatAmount: 0,
          fiatCurrency: currency,
          channel: 'GLIFE_WALLET_SPEND',
          gps: gpsText,
          detail: `ใช้เหรียญในระบบ G-LIFE จำนวน ${coins.toLocaleString()} Coins`,
        }),
      });
      const data = await res.json();
      if (!data?.ok) {
        setStatusMsg(data?.error || 'ใช้เหรียญไม่สำเร็จ');
        return;
      }
      if (typeof data.newBalance === 'number') {
        setBalance(data.newBalance);
      }
      setStatusMsg(`หักเหรียญสำเร็จ (-${coins.toLocaleString()} Coins)`);
      await loadWallet();
    } catch {
      setStatusMsg('เกิดข้อผิดพลาดระหว่างหักเหรียญ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-4 rounded-2xl bg-slate-950 text-slate-100 border border-cyan-500/30 shadow-lg space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-extrabold text-cyan-300">G-LIFE TrueMoney-Style Coin Wallet</h2>
          <p className="text-xs text-slate-400">
            ผู้ใช้: {user?.displayName || 'สมาชิก G-LIFE'} ({user?.relationRole || 'user'}) • ภาษา: {lang.toUpperCase()} • GPS: {gpsText}
          </p>
        </div>
        <div className="text-right px-4 py-2 rounded-2xl bg-cyan-950/70 border border-cyan-400/40">
          <div className="text-[11px] text-cyan-300">ยอดเหรียญคงเหลือ</div>
          <div className="text-xl font-black text-white">{balance.toLocaleString()} Coins</div>
          <div className="text-[11px] text-slate-400">เรตปัจจุบัน: 1 {currency} = {coinPerFiat} Coin</div>
        </div>
      </div>

      <form onSubmit={handleBankTopup} className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-white">1. เติมเงินจากแอปธนาคารเข้าระบบเหรียญ</h3>
          <span className="text-xs font-bold text-emerald-400">รับเหรียญ: +{previewCoins.toLocaleString()} Coins</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_FIAT_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setFiatAmount(String(amt))}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                Number(fiatAmount) === amt
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-cyan-500/50'
              }`}
            >
              +{amt.toLocaleString()} {currency}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">ยอดเงินโอนจากแอปธนาคาร ({currency})</label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={fiatAmount}
              onChange={(e) => setFiatAmount(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">แอปธนาคาร / ช่องทางโอน</label>
            <select
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
            >
              {BANK_CHANNELS.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">เลขอ้างอิงสลิป / รหัสโอน</label>
            <input
              type="text"
              placeholder="เช่น 016350123456789"
              value={bankRefNo}
              onChange={(e) => setBankRefNo(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="h-10 px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black disabled:opacity-50"
          >
            {loading ? 'กำลังบันทึก...' : `ยืนยันเติมเงินจากแอปธนาคาร (+${previewCoins.toLocaleString()} Coins)`}
          </button>

          <div className="flex items-center gap-2">
            <input
              type="number"
              min="1"
              step="1"
              value={spendCoinAmount}
              onChange={(e) => setSpendCoinAmount(e.target.value)}
              className="h-10 w-24 px-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
            />
            <button
              type="button"
              disabled={loading}
              onClick={handleSpendCoins}
              className="h-10 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-600 disabled:opacity-50"
            >
              ใช้เหรียญ
            </button>
          </div>
        </div>
      </form>

      <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
        <h3 className="text-sm font-extrabold text-white">2. โอนเหรียญระหว่างบัญชี (ครอบครัว / ผู้ป่วยติดเตียง / เพื่อนร่วมระบบ)</h3>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="User ID ผู้รับเหรียญ"
            value={recipientUserId}
            onChange={(e) => setRecipientUserId(e.target.value)}
            className="h-10 flex-1 min-w-52 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
          />
          <input
            type="number"
            min="1"
            step="1"
            value={transferCoinAmount}
            onChange={(e) => setTransferCoinAmount(e.target.value)}
            className="h-10 w-28 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
          />
          <button
            type="button"
            disabled={loading}
            onClick={handleTransferCoins}
            className="h-10 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black disabled:opacity-50"
          >
            โอนเหรียญ
          </button>
        </div>
      </div>

      <div className="text-xs text-cyan-200 bg-cyan-950/40 px-3.5 py-2.5 rounded-xl border border-cyan-500/20">
        {statusMsg}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">ประวัติรายการกระเป๋าเหรียญล่าสุด</h3>
          <button
            type="button"
            onClick={loadWallet}
            className="text-xs text-cyan-300 hover:underline"
          >
            รีเฟรชรายการ
          </button>
        </div>

        {transactions.length === 0 ? (
          <div className="text-xs text-slate-500 bg-slate-900/60 p-3 rounded-xl border border-slate-800">
            ยังไม่มีประวัติธุรกรรมในระบบสำหรับบัญชีนี้
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs"
              >
                <div>
                  <div className="font-bold text-white">
                    {tx.txType} • {tx.detail || 'รายการเหรียญ G-LIFE'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    สถานะ: {tx.status || 'APPROVED'} • {tx.fiatAmount > 0 ? `ยอดโอน ${tx.fiatAmount.toLocaleString()} ${tx.fiatCurrency} • ` : ''}{tx.createdAt ? new Date(tx.createdAt).toLocaleString('th-TH') : ''}
                  </div>
                </div>
                <div className={`font-black ${tx.txType === 'TOPUP' ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {tx.txType === 'TOPUP' ? '+' : '-'}{tx.coinAmount.toLocaleString()} Coins
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
