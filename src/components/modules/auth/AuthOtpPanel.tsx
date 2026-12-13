'use client';
import React from 'react';

interface Props {
  otpInput: string;
  onChangeOtpInput: (val: string) => void;
  generatedOtp: string | null;
  otpMessage: string;
  submitLabel: string;
  onRequestOtp: () => void;
}

export default function AuthOtpPanel({
  otpInput,
  onChangeOtpInput,
  generatedOtp,
  otpMessage,
  submitLabel,
  onRequestOtp,
}: Props) {
  return (
    <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-extrabold text-slate-900">
            ยืนยันรหัส OTP 6 หลัก (บังคับทุกครั้งก่อนบันทึก)
          </div>
          <div className="text-xs text-slate-600">{otpMessage}</div>
        </div>

        <button
          type="button"
          onClick={onRequestOtp}
          className="px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
        >
          ขอรหัส OTP 6 หลัก
        </button>
      </div>

      {generatedOtp && (
        <div className="text-xs font-extrabold text-[#06C755]">
          รหัส OTP ที่สร้างสำหรับทดสอบ: {generatedOtp}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={otpInput}
          onChange={(e) => onChangeOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="กรอกรหัส OTP 6 หลัก..."
          className="flex-1 min-h-[46px] px-4 rounded-xl bg-white border border-slate-200 text-sm font-extrabold tracking-widest text-slate-900 outline-none focus:border-[#06C755]"
        />
        <button
          type="submit"
          className="min-h-[46px] px-6 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white text-sm font-extrabold transition"
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}
