'use client';
import React, { useState } from 'react';
import { DIAL_CODES, type GlifeSessionUser } from './authTypes';

interface Props {
  dialCode: string;
  onDialCodeChange: (v: string) => void;
  onSendOtp: (target: string, purpose: string) => Promise<void>;
  onVerifyOtp: (target: string, code: string) => Promise<boolean>;
  demoOtpHint: string;
  onError: (msg: string) => void;
  onSuccess: (user: GlifeSessionUser) => void;
}

export default function AuthRecoverTab({
  dialCode,
  onDialCodeChange,
  onSendOtp,
  onVerifyOtp,
  demoOtpHint,
  onError,
  onSuccess,
}: Props) {
  const [recMethod, setRecMethod] = useState<'email' | 'phone' | 'id_card'>('email');
  const [recVerifyVal, setRecVerifyVal] = useState('');
  const [recBirthDate, setRecBirthDate] = useState('');
  const [recNewPhone, setRecNewPhone] = useState('');
  const [recNewEmail, setRecNewEmail] = useState('');
  const [recNewPass, setRecNewPass] = useState('');
  const [recOtpCode, setRecOtpCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    onError('');
    try {
      const otpTarget = recNewPhone.trim() || recNewEmail.trim() || recVerifyVal.trim();
      const trimmedCode = recOtpCode.trim();

      if (!trimmedCode) {
        onError('กรุณากดขอรหัส OTP และกรอกรหัส 6 หลักก่อนบันทึกค่ะ');
        setLoading(false);
        return;
      }

      const ok = await onVerifyOtp(otpTarget, trimmedCode);
      if (!ok) {
        setLoading(false);
        return;
      }

      const formattedVerify =
        recMethod === 'phone' && !recVerifyVal.startsWith('+')
          ? `${dialCode}${recVerifyVal.trim().replace(/^0+/, '')}`
          : recVerifyVal.trim();

      const formattedNewPhone = recNewPhone.trim()
        ? recNewPhone.startsWith('+')
          ? recNewPhone.trim()
          : `${dialCode}${recNewPhone.trim().replace(/^0+/, '')}`
        : '';

      const res = await fetch('/api/modules/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'reset_credentials',
          verifyType: recMethod,
          verifyValue: formattedVerify,
          birthDate: recBirthDate,
          newPhone: formattedNewPhone,
          newEmail: recNewEmail.trim(),
          newPassword: recNewPass.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.user) {
        localStorage.setItem('glife_active_user', JSON.stringify(data.user));
        onSuccess(data.user);
      } else {
        onError(data.error || 'กู้คืนและแก้ไขข้อมูลไม่สำเร็จ');
      }
    } catch {
      onError('เกิดข้อผิดพลาดในการเชื่อมต่อ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/30 text-xs text-amber-200">
        เลือกวิธีตรวจสอบตัวตนด้านล่างเพื่อตั้งค่าเบอร์มือถือ อีเมล หรือรหัสผ่านใหม่ได้ทันที
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <button type="button" onClick={() => setRecMethod('email')} className={`py-2 px-2 rounded-xl text-[11px] font-bold border ${recMethod === 'email' ? 'bg-amber-600 text-slate-950 border-amber-400' : 'bg-slate-950 text-slate-300 border-slate-700'}`}>
          ยืนยันด้วยอีเมล
        </button>
        <button type="button" onClick={() => setRecMethod('phone')} className={`py-2 px-2 rounded-xl text-[11px] font-bold border ${recMethod === 'phone' ? 'bg-amber-600 text-slate-950 border-amber-400' : 'bg-slate-950 text-slate-300 border-slate-700'}`}>
          ยืนยันด้วยเบอร์เดิม
        </button>
        <button type="button" onClick={() => setRecMethod('id_card')} className={`py-2 px-2 rounded-xl text-[11px] font-bold border ${recMethod === 'id_card' ? 'bg-amber-600 text-slate-950 border-amber-400' : 'bg-slate-950 text-slate-300 border-slate-700'}`}>
          บัตร ปชช./Passport
        </button>
      </div>

      <div>
        <label className="block text-[11px] text-slate-300 mb-1">ข้อมูลเดิมที่เคยลงทะเบียนไว้ *</label>
        <input
          type={recMethod === 'email' ? 'email' : 'text'}
          required
          value={recVerifyVal}
          onChange={(e) => setRecVerifyVal(e.target.value)}
          placeholder="อีเมลเดิม เบอร์เดิม หรือเลขบัตร/Passport"
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
        />
      </div>

      {recMethod === 'id_card' && (
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">วันเดือนปีเกิด *</label>
          <input type="date" required value={recBirthDate} onChange={(e) => setRecBirthDate(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-800">
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">เบอร์มือถือใหม่</label>
          <div className="flex gap-1">
            <select value={dialCode} onChange={(e) => onDialCodeChange(e.target.value)} className="px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
              {DIAL_CODES.map((d) => <option key={d.code} value={d.code}>{d.code}</option>)}
            </select>
            <input type="tel" value={recNewPhone} onChange={(e) => setRecNewPhone(e.target.value)} placeholder="เบอร์มือถือใหม่" className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
        </div>
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">อีเมลใหม่</label>
          <input type="email" value={recNewEmail} onChange={(e) => setRecNewEmail(e.target.value)} placeholder="อีเมลใหม่" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
        </div>
      </div>

      <div>
        <label className="block text-[11px] text-slate-300 mb-1">รหัสผ่านใหม่ *</label>
        <input type="password" required value={recNewPass} onChange={(e) => setRecNewPass(e.target.value)} placeholder="อย่างน้อย 6 ตัวอักษร" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
      </div>

      <div className="p-3 rounded-xl bg-slate-950 border border-amber-500/30 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-300">ยืนยันรหัส OTP</span>
          <button
            type="button"
            onClick={() => {
              const target = recNewPhone.trim()
                ? recNewPhone.startsWith('+')
                  ? recNewPhone.trim()
                  : `${dialCode}${recNewPhone.trim().replace(/^0+/, '')}`
                : recNewEmail.trim() || recVerifyVal.trim();
              onSendOtp(target, 'RESET_CREDENTIALS');
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-slate-950 text-xs font-bold"
          >
            ขอรหัส OTP
          </button>
        </div>
        {demoOtpHint && <div className="text-xs text-emerald-300 font-mono">OTP: <strong>{demoOtpHint}</strong></div>}
        <input type="text" required maxLength={6} value={recOtpCode} onChange={(e) => setRecOtpCode(e.target.value)} placeholder="รหัส OTP 6 หลัก" className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white tracking-widest" />
      </div>

      <button type="submit" disabled={loading} className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow-lg">
        {loading ? 'กำลังอัปเดตข้อมูลบัญชี...' : 'ยืนยันแก้ไขข้อมูลและเข้าสู่ระบบ'}
      </button>
    </form>
  );
}
