'use client';
import React from 'react';
import AuthOtpPanel from './AuthOtpPanel';
import { RegisteredMemberProfile, UserGroupType } from './AuthProfileTypes';

interface Props {
  members: RegisteredMemberProfile[];
  selectedMemberId: string;
  onSelectMemberId: (id: string) => void;
  editDisplayName: string;
  onChangeEditDisplayName: (val: string) => void;
  newAccountOrPhone: string;
  onChangeNewAccountOrPhone: (val: string) => void;
  editUserGroup: UserGroupType;
  onChangeEditUserGroup: (val: UserGroupType) => void;
  subProfileName: string;
  onChangeSubProfileName: (val: string) => void;
  subProfileRelation: string;
  onChangeSubProfileRelation: (val: string) => void;
  otpInput: string;
  onChangeOtpInput: (val: string) => void;
  generatedOtp: string | null;
  otpMessage: string;
  onRequestOtp: () => void;
  onSubmitEdit: (e: React.FormEvent) => void;
}

export default function AuthEditMemberPanel({
  members,
  selectedMemberId,
  onSelectMemberId,
  editDisplayName,
  onChangeEditDisplayName,
  newAccountOrPhone,
  onChangeNewAccountOrPhone,
  editUserGroup,
  onChangeEditUserGroup,
  subProfileName,
  onChangeSubProfileName,
  subProfileRelation,
  onChangeSubProfileRelation,
  otpInput,
  onChangeOtpInput,
  generatedOtp,
  otpMessage,
  onRequestOtp,
  onSubmitEdit,
}: Props) {
  const currentMember = members.find((m) => m.memberId === selectedMemberId) || members[0];

  return (
    <form
      onSubmit={onSubmitEdit}
      className="space-y-4 p-4 rounded-2xl bg-slate-50 border border-slate-200"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-extrabold text-slate-900">
            แก้ไขข้อมูลสมาชิก & เปลี่ยนเบอร์โทร (ง่ายในหน้าเดียว)
          </div>
          <div className="text-xs text-slate-500">
            เป็นสมาชิกเดิมอยู่แล้วให้แก้ที่นี่ได้เลย ไม่ต้องสมัครซ้ำ และเก็บประวัติเบอร์เดิมไว้ครบค่ะ
          </div>
        </div>
      </div>

      {members.length > 0 ? (
        <div className="space-y-1">
          <label htmlFor="select-member-edit" className="text-xs font-bold text-slate-800">
            เลือกบัญชีสมาชิกที่ต้องการแก้ไข
          </label>
          <select
            id="select-member-edit"
            value={currentMember?.memberId || ''}
            onChange={(e) => onSelectMemberId(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-900 outline-none focus:border-[#06C755]"
          >
            {members.map((m) => (
              <option key={m.memberId} value={m.memberId}>
                {m.displayName} • เบอร์/บัญชีปัจจุบัน: {m.accountId}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
          ยังไม่มีสมาชิกในระบบเครื่องนี้ สามารถกรอกข้อมูลเพื่ออัปเดตหรือสมัครสมาชิกใหม่ในแท็บแรกได้เลยค่ะ
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="edit-display-name" className="text-xs font-bold text-slate-800">
            ชื่อที่แสดง / ชื่อที่อยากให้เรียก
          </label>
          <input
            id="edit-display-name"
            type="text"
            value={editDisplayName}
            onChange={(e) => onChangeEditDisplayName(e.target.value)}
            placeholder="กรอกชื่อที่ต้องการใช้..."
            className="w-full min-h-[46px] px-4 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 outline-none focus:border-[#06C755]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="edit-new-phone" className="text-xs font-bold text-slate-800">
            เปลี่ยนเบอร์โทรใหม่ / รหัสบัญชีใหม่ (ถ้ามี)
          </label>
          <input
            id="edit-new-phone"
            type="text"
            value={newAccountOrPhone}
            onChange={(e) => onChangeNewAccountOrPhone(e.target.value)}
            placeholder={
              currentMember
                ? `ปัจจุบัน: ${currentMember.accountId} (พิมพ์เบอร์ใหม่ถ้าเปลี่ยนเบอร์)`
                : 'พิมพ์เบอร์โทรหรือบัญชี...'
            }
            className="w-full min-h-[46px] px-4 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 outline-none focus:border-[#06C755]"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="edit-user-group" className="text-xs font-bold text-slate-800">
          กลุ่มผู้ใช้งาน
        </label>
        <select
          id="edit-user-group"
          value={editUserGroup}
          onChange={(e) => onChangeEditUserGroup(e.target.value as UserGroupType)}
          className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-900 outline-none focus:border-[#06C755]"
        >
          <option value="GENERAL_FAMILY">ทั่วไป / ครอบครัว</option>
          <option value="CHILD_YOUTH">เด็ก / เยาวชน</option>
          <option value="ELDERLY_VULNERABLE">ผู้สูงอายุ / กลุ่มเปราะบาง</option>
        </select>
      </div>

      <div className="pt-2 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          value={subProfileName}
          onChange={(e) => onChangeSubProfileName(e.target.value)}
          placeholder="เพิ่มคนในบ้าน/ผู้ดูแล (ไม่บังคับ)..."
          className="min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none focus:border-[#06C755]"
        />
        <select
          aria-label="ความสัมพันธ์คนในบ้าน"
          value={subProfileRelation}
          onChange={(e) => onChangeSubProfileRelation(e.target.value)}
          className="min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900 outline-none focus:border-[#06C755]"
        >
          <option value="ผู้สูงอายุในบ้าน">ผู้สูงอายุในบ้าน</option>
          <option value="บุตรหลาน / เยาวชน">บุตรหลาน / เยาวชน</option>
          <option value="ผู้ดูแลประจำ">ผู้ดูแลประจำ</option>
          <option value="คู่ชีวิต / คนในครอบครัว">คู่ชีวิต / คนในครอบครัว</option>
        </select>
      </div>

      <AuthOtpPanel
        otpInput={otpInput}
        onChangeOtpInput={onChangeOtpInput}
        generatedOtp={generatedOtp}
        otpMessage={otpMessage}
        submitLabel="ยืนยัน OTP & บันทึกการแก้ไข"
        onRequestOtp={onRequestOtp}
      />
    </form>
  );
}
