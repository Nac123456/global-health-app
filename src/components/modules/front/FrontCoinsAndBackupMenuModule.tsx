'use client';
import React, { useEffect, useState } from 'react';

interface Props {
  userName: string;
  onLogAction: (detail: string) => void;
}

type CoinSpendCategory = 'HERBAL_MED' | 'DELIVERY_FEE' | 'DOCTOR_VISIT' | 'NURSE_CARE';

const SPEND_OPTIONS: Array<{ id: CoinSpendCategory; label: string; coins: number }> = [
  { id: 'HERBAL_MED', label: 'ซื้อยาสมุนไพร', coins: 25 },
  { id: 'DELIVERY_FEE', label: 'ค่าขนส่งยา', coins: 10 },
  { id: 'DOCTOR_VISIT', label: 'ค่าตรวจรักษากับหมอจริง', coins: 80 },
  { id: 'NURSE_CARE', label: 'ค่าพยาบาลไปดูแลจริง', coins: 120 },
];

export default function FrontCoinsAndBackupMenuModule({ userName, onLogAction }: Props) {
  const [coins, setCoins] = useState<number>(() => {
    try {
      if (typeof window !== 'undefined') {
        const saved = Number(localStorage.getItem('glife_coins_balance_v1'));
        if (!Number.isNaN(saved) && saved >= 0) return saved;
      }
    } catch {}
    return 150;
  });

  const [topupBaht, setTopupBaht] = useState<string>('100');
  const [bahtPerCoin, setBahtPerCoin] = useState<number>(() => {
    try {
      if (typeof window !== 'undefined') {
        const rate = Number(localStorage.getItem('glife_coin_rate_v1'));
        if (!Number.isNaN(rate) && rate > 0) return rate;
      }
    } catch {}
    return 1;
  });

  const [spendCategory, setSpendCategory] = useState<CoinSpendCategory>('HERBAL_MED');
  const [recipientName, setRecipientName] = useState<string>('');
  const [transferAmount, setTransferAmount] = useState<string>('20');
  const [otpIssued, setOtpIssued] = useState<string>('');
  const [otpSecondsLeft, setOtpSecondsLeft] = useState<number>(0);
  const [otpInput, setOtpInput] = useState<string>('');
  const [backupCode, setBackupCode] = useState<string>('GLF-BK-READY');
  const [coinNote, setCoinNote] = useState<string>('พร้อมเติมเงิน ใช้จ่ายบริการจริง และโอนเหรียญด้วย OTP');

  useEffect(() => {
    if (!otpIssued) return;
    const timer = setInterval(() => {
      setOtpSecondsLeft((prev) => {
        if (prev <= 1) {
          setOtpIssued('');
          setCoinNote('รหัส OTP หมดอายุแล้ว กรุณากดขอรหัส OTP ใหม่ค่ะ');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [otpIssued]);

  useEffect(() => {
    const syncRateFromAdmin = () => {
      try {
        if (typeof window !== 'undefined') {
          const latest = Number(localStorage.getItem('glife_coin_rate_v1'));
          if (!Number.isNaN(latest) && latest > 0) setBahtPerCoin(latest);
        }
      } catch {}
    };
    syncRateFromAdmin();
    window.addEventListener('focus', syncRateFromAdmin);
    window.addEventListener('storage', syncRateFromAdmin);
    return () => {
      window.removeEventListener('focus', syncRateFromAdmin);
      window.removeEventListener('storage', syncRateFromAdmin);
    };
  }, []);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('glife_coins_balance_v1', String(coins));
      }
    } catch {}
  }, [coins]);

  const handleTopupCoins = (e: React.FormEvent) => {
    e.preventDefault();
    const baht = Number(topupBaht);
    if (Number.isNaN(baht) || baht <= 0) return;
    const rate = bahtPerCoin > 0 ? bahtPerCoin : 1;
    const gained = Math.max(1, Math.floor(baht / rate));
    setCoins((prev) => prev + gained);
    const msg = `เติมเงิน ${baht} บาท (เรต ${rate} บาท/เหรียญ) ได้รับ ${gained} เหรียญ`;
    setCoinNote(msg);
    onLogAction(msg);
  };

  const handleSpendService = () => {
    const item = SPEND_OPTIONS.find((x) => x.id === spendCategory) || SPEND_OPTIONS[0];
    if (coins < item.coins) {
      setCoinNote(`เหรียญไม่พอสำหรับ "${item.label}" (ต้องการ ${item.coins} เหรียญ)`);
      return;
    }
    setCoins((prev) => prev - item.coins);
    const msg = `ใช้ ${item.coins} เหรียญ สำหรับ "${item.label}" (${userName})`;
    setCoinNote(msg);
    onLogAction(msg);
  };

  const handleRequestOtp = () => {
    const amt = Number(transferAmount);
    if (!recipientName.trim() || Number.isNaN(amt) || amt <= 0) {
      setCoinNote('กรอกชื่อผู้รับและจำนวนเหรียญก่อนขอ OTP ค่ะ');
      return;
    }
    if (coins < amt) {
      setCoinNote('เหรียญคงเหลือไม่พอโอนค่ะ');
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setOtpIssued(code);
    setOtpSecondsLeft(60);
    setOtpInput('');
    const msg = `ออกรหัส OTP [${code}] สำหรับโอน ${amt} เหรียญ ให้ "${recipientName.trim()}" (รอยืนยัน OTP)`;
    setCoinNote(msg);
    onLogAction(msg);
  };

  const handleConfirmTransferWithOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(transferAmount);
    if (!otpIssued) {
      setCoinNote('กรุณากด "ขอรหัส OTP" ก่อนยืนยันการโอนค่ะ');
      return;
    }
    if (otpInput.trim() !== otpIssued) {
      setCoinNote('รหัส OTP ไม่ถูกต้อง โอนเหรียญไม่สำเร็จค่ะ');
      onLogAction(`ยืนยัน OTP ผิดพลาด สำหรับโอนให้ "${recipientName.trim()}"`);
      return;
    }
    if (coins < amt || amt <= 0) {
      setCoinNote('เหรียญไม่พอโอนค่ะ');
      return;
    }
    setCoins((prev) => prev - amt);
    const receiver = recipientName.trim();
    setOtpIssued('');
    setOtpInput('');
    setRecipientName('');
    const msg = `ยืนยัน OTP สำเร็จ! โอน ${amt} เหรียญ ให้ "${receiver}" เรียบร้อยแล้ว`;
    setCoinNote(msg);
    onLogAction(msg);
  };

  const safeRate = bahtPerCoin > 0 ? bahtPerCoin : 1;
  const numericTopupBaht = Number(topupBaht) || 0;

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-500">เหรียญคงเหลือของ {userName}</div>
          <div className="text-2xl font-extrabold text-[#06C755]">{coins} เหรียญ</div>
          <div className="text-[11px] text-slate-600">
            เรตส่วนต่างปัจจุบันจากหลังบ้าน: {bahtPerCoin} บาท / เหรียญ • {coinNote}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            const nextRate = bahtPerCoin === 1 ? 2 : 1;
            setBahtPerCoin(nextRate);
            try {
              if (typeof window !== 'undefined') localStorage.setItem('glife_coin_rate_v1', String(nextRate));
            } catch {}
            onLogAction(`ซิงก์เรตส่วนต่างเหรียญจากหลังบ้าน: ${nextRate} บาท/เหรียญ`);
          }}
          className="px-3.5 py-2 rounded-full bg-slate-900 text-white text-xs font-bold"
        >
          ซิงก์เรตหลังบ้าน ({bahtPerCoin}฿)
        </button>
      </div>

      <form onSubmit={handleTopupCoins} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap gap-2 items-center">
        <span className="text-xs font-extrabold text-slate-900">เติมเงินเข้าระบบ (บาท):</span>
        <div className="flex flex-wrap gap-1.5 w-full mb-1">
          {['100', '300', '500', '1000'].map((bAmt) => (
            <button
              key={bAmt}
              type="button"
              onClick={() => setTopupBaht(bAmt)}
              className={`px-2.5 py-1 rounded-full border text-[11px] font-bold transition ${topupBaht === bAmt ? 'bg-[#06C755] border-[#06C755] text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-[#06C755]'}`}
            >
              {Number(bAmt).toLocaleString()} บ.
            </button>
          ))}
        </div>
        <input
          type="number"
          min={1}
          value={topupBaht}
          onChange={(e) => setTopupBaht(e.target.value)}
          className="w-28 h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
        />
        <button
          type="button"
          onClick={() => setTopupBaht('')}
          className="px-2.5 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
        >
          ล้างยอดเติม
        </button>
        <button
          type="button"
          onClick={() => {
            const estCoins = (numericTopupBaht / safeRate).toFixed(2);
            const msg = `เติม ${numericTopupBaht.toLocaleString()} บาท ได้รับเหรียญประมาณ ${estCoins} เหรียญ (เรต ${safeRate} บ./เหรียญ)`;
            setCoinNote(msg);
            onLogAction(msg);
          }}
          className="px-2.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
        >
          คำนวณเหรียญเติม
        </button>
        <div data-testid="topupPreviewBaht" className="text-[11px] font-semibold text-emerald-700">
          เหรียญที่จะได้รับประมาณ: {(numericTopupBaht / safeRate).toFixed(2)} เหรียญ
        </div>
        <span className="text-xs font-bold text-[#06C755]">
          ≈ {Math.max(0, Math.floor(numericTopupBaht / safeRate))} เหรียญ
        </span>
        <button type="submit" className="h-10 px-4 rounded-full bg-[#06C755] text-white text-xs font-extrabold">
          เติมเหรียญ
        </button>
      </form>

      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
        <div className="text-xs font-extrabold text-slate-900">
          ใช้เหรียญชำระบริการจริง (ยาสมุนไพร • ขนส่งยา • ตรวจกับหมอ • พยาบาลดูแล)
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="หมวดการใช้เหรียญ"
            value={spendCategory}
            onChange={(e) => setSpendCategory(e.target.value as CoinSpendCategory)}
            className="flex-1 min-w-[210px] h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
          >
            {SPEND_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label} ({opt.coins} เหรียญ)
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleSpendService}
            className="h-10 px-4 rounded-full bg-slate-900 text-white text-xs font-extrabold"
          >
            ยืนยันใช้เหรียญ
          </button>
        </div>
      </div>

      <form onSubmit={handleConfirmTransferWithOtp} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-slate-900">โอนเหรียญให้กัน (บังคับยืนยัน OTP 6 หลักทุกครั้ง)</span>
          <button
            type="button"
            onClick={handleRequestOtp}
            className="px-3 py-1.5 rounded-full bg-amber-500 text-white text-xs font-extrabold"
          >
            ขอรหัส OTP
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(() => {
            try {
              if (typeof window !== 'undefined') {
                const raw = localStorage.getItem('glife_front_friends_v1');
                if (raw) {
                  const arr = JSON.parse(raw) as Array<{ name?: string; status?: string }>;
                  const names = arr.filter((x) => x?.name && x?.status !== 'BLOCKED').map((x) => String(x.name));
                  if (names.length > 0) return names;
                }
              }
            } catch {}
            return ['คุณญาสินี', 'พยาบาลประจำศูนย์ G-LIFE'];
          })().map((presetName) => (
            <button
              key={presetName}
              type="button"
              onClick={() => setRecipientName(presetName)}
              className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:border-[#06C755]"
            >
              + เลือก {presetName}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder="ชื่อผู้รับเหรียญ..."
            className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
          />
          <input
            type="number"
            min={1}
            value={transferAmount}
            onChange={(e) => setTransferAmount(e.target.value)}
            placeholder="จำนวนเหรียญ..."
            className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
          />
          <input
            type="text"
            value={otpInput}
            onChange={(e) => setOtpInput(e.target.value)}
            placeholder="กรอกรหัส OTP 6 หลัก..."
            className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
          />
        </div>

        {otpIssued && (
          <div className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">
            รหัส OTP สำหรับยืนยันการโอนครั้งนี้: <span className="font-extrabold">{otpIssued}</span> (เหลือเวลา {otpSecondsLeft} วินาที)
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="submit"
            className="h-10 px-5 rounded-full bg-[#06C755] text-white text-xs font-extrabold"
          >
            ยืนยัน OTP และโอนเหรียญ
          </button>
          <button
            type="button"
            onClick={() => {
              const code = `GLF-BK-${Date.now().toString().slice(-6)}`;
              setBackupCode(code);
              onLogAction(`สำรองข้อมูลเหรียญ & บัญชี: ${code}`);
            }}
            className="h-10 px-4 rounded-full bg-white border border-slate-200 text-slate-800 text-xs font-bold"
          >
            สำรองข้อมูล ({backupCode})
          </button>
        </div>
      </form>
    </div>
  );
}