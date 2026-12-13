'use client';
import React from 'react';

interface Props {
  submitLabel: string;
  otpNotice: string;
  otpInput: string;
  onChangeOtpInput: (val: string) => void;
  onRequestOtp: () => void;
  onConfirmOtp: () => void;
}

export default function AuthOtpPanel({
  submitLabel,
  otpNotice,
  otpInput,
  onChangeOtpInput,
  onRequestOtp,
  onConfirmOtp,
}: Props) {
  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-800">
          ยืนยันรหัส OTP 6 หลัก (บังคับทุกครั้งก่อนบันทึก)
        </span>
        <button
          type="button"
          onClick={onRequestOtp}
          className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white font-bold text-xs transition"
        >
          ขอรหัส OTP 6 หลัก
        </button>
      </div>

      {otpNotice && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
          {otpNotice}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          aria-label="กรอกรหัส OTP 6 หลัก"
          value={otpInput}
          onChange={(e) => onChangeOtpInput(e.target.value.replace(/\D/g, ''))}
          placeholder="กรอกรหัส OTP 6 หลัก"
          className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-[#111111] font-mono text-lg font-bold tracking-[0.35em] outline-none focus:border-[#06C755]"
        />
        <button
          type="button"
          onClick={onConfirmOtp}
          className="min-h-[48px] px-6 py-2.5 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white font-bold text-sm transition"
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}
