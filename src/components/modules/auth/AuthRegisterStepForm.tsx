'use client';
import React, { useState } from 'react';
import AuthOtpPanel from './AuthOtpPanel';
import { UserGroupType } from './AuthProfileTypes';

interface Props {
  region: string;
  onChangeRegion: (val: string) => void;
  displayName: string;
  onChangeDisplayName: (val: string) => void;
  accountId: string;
  onChangeAccountId: (val: string) => void;
  password: string;
  onChangePassword: (val: string) => void;
  userGroup: UserGroupType;
  onChangeUserGroup: (val: UserGroupType) => void;
  otpInput: string;
  onChangeOtpInput: (val: string) => void;
  generatedOtp: string | null;
  otpMessage: string;
  onRequestOtp: () => void;
  onVerifyAndSubmit: (e: React.FormEvent) => void;
}

const GROUP_CARDS: Array<{
  id: UserGroupType;
  title: string;
  desc: string;
}> = [
  {
    id: 'GENERAL_FAMILY',
    title: 'ทั่วไป / ครอบครัว',
    desc: 'ใช้งานครบทุกเมนู ดูแลสุขภาพคนในบ้าน',
  },
  {
    id: 'CHILD_YOUTH',
    title: 'เด็ก / เยาวชน',
    desc: 'เมนูเข้าใจง่าย มีผู้ปกครองหรือผู้ดูแลช่วยดู',
  },
  {
    id: 'ELDERLY_VULNERABLE',
    title: 'ผู้สูงอายุ / กลุ่มเปราะบาง',
    desc: 'ปุ่มใหญ่ อ่านง่าย เชื่อมต่อเสียงและผู้ดูแลได้ไว',
  },
];

export default function AuthRegisterStepForm({
  region,
  onChangeRegion,
  displayName,
  onChangeDisplayName,
  accountId,
  onChangeAccountId,
  password,
  onChangePassword,
  userGroup,
  onChangeUserGroup,
  otpInput,
  onChangeOtpInput,
  generatedOtp,
  otpMessage,
  onRequestOtp,
  onVerifyAndSubmit,
}: Props) {
  const [step, setStep] = useState<1 | 2>(1);

  return (
    <form onSubmit={onVerifyAndSubmit} className="space-y-4">
      {/* ตัวระบุขั้นตอนแบบสั้น 2 ขั้น */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setStep(1)}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold border transition ${
            step === 1
              ? 'bg-[#06C755] text-white border-[#06C755]'
              : 'bg-slate-50 text-slate-700 border-slate-200'
          }`}
        >
          ขั้นที่ 1: เลือกกลุ่ม & ชื่อเรียก
        </button>
        <button
          type="button"
          onClick={() => setStep(2)}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold border transition ${
            step === 2
              ? 'bg-[#06C755] text-white border-[#06C755]'
              : 'bg-slate-50 text-slate-700 border-slate-200'
          }`}
        >
          ขั้นที่ 2: บัญชี & ยืนยัน OTP
        </button>
      </div>

      {step === 1 && (
        <div className="space-y-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div className="space-y-2">
            <div className="text-sm font-extrabold text-slate-900">
              ผู้ใช้งานอยู่ในกลุ่มใดคะ? (กดเลือกได้เลย)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {GROUP_CARDS.map((card) => {
                const active = userGroup === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => onChangeUserGroup(card.id)}
                    className={`text-left p-3.5 rounded-2xl border transition space-y-1 ${
                      active
                        ? 'bg-emerald-50 border-[#06C755] ring-2 ring-[#06C755]/25'
                        : 'bg-white border-slate-200 hover:bg-slate-100/60'
                    }`}
                  >
                    <div className="text-sm font-extrabold text-slate-900">{card.title}</div>
                    <div className="text-xs text-slate-600 leading-snug">{card.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="reg-display-name" className="text-xs font-bold text-slate-800">
                ชื่อที่อยากให้เรียก (เช่น ชื่อเล่น หรือชื่อผู้สูงอายุ)
              </label>
              <input
                id="reg-display-name"
                type="text"
                value={displayName}
                onChange={(e) => onChangeDisplayName(e.target.value)}
                placeholder="พิมพ์ชื่อที่อยากให้เรียก..."
                className="w-full min-h-[48px] px-4 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 outline-none focus:border-[#06C755]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-region" className="text-xs font-bold text-slate-800">
                ประเทศ / ภูมิภาค
              </label>
              <select
                id="reg-region"
                value={region}
                onChange={(e) => onChangeRegion(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-900 outline-none focus:border-[#06C755]"
              >
                <option value="GLOBAL">ทุกประเทศทั่วโลก (Global)</option>
                <option value="TH">ประเทศไทย (Thailand)</option>
                <option value="JP">ญี่ปุ่น (Japan)</option>
                <option value="US">สหรัฐอเมริกา (United States)</option>
                <option value="SG">สิงคโปร์ (Singapore)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[48px] px-6 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white text-sm font-extrabold transition"
            >
              ถัดไป: ตั้งบัญชี & OTP
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">
              กลุ่มที่เลือก:{' '}
              <strong className="text-slate-900">
                {GROUP_CARDS.find((g) => g.id === userGroup)?.title || 'ทั่วไป / ครอบครัว'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-xs font-bold text-[#06C755] hover:underline"
            >
              กลับไปแก้ขั้นที่ 1
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="reg-account-id" className="text-xs font-bold text-slate-800">
                เบอร์โทร หรือ รหัสบัญชีสมาชิก
              </label>
              <input
                id="reg-account-id"
                type="text"
                value={accountId}
                onChange={(e) => onChangeAccountId(e.target.value)}
                placeholder="เช่น เบอร์โทรหรือรหัสสมาชิก..."
                className="w-full min-h-[48px] px-4 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 outline-none focus:border-[#06C755]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-password" className="text-xs font-bold text-slate-800">
                รหัสผ่านสำหรับเข้าใช้งาน
              </label>
              <input
                id="reg-password"
                type="password"
                value={password}
                onChange={(e) => onChangePassword(e.target.value)}
                placeholder="ตั้งรหัสผ่านที่จำง่าย..."
                className="w-full min-h-[48px] px-4 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 outline-none focus:border-[#06C755]"
              />
            </div>
          </div>

          <AuthOtpPanel
            otpInput={otpInput}
            onChangeOtpInput={onChangeOtpInput}
            generatedOtp={generatedOtp}
            otpMessage={otpMessage}
            submitLabel="ยืนยัน OTP & สมัครสมาชิก"
            onRequestOtp={onRequestOtp}
          />
        </div>
      )}
    </form>
  );
}
