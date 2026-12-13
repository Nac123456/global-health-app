'use client';

export interface GlifeSessionUser {
  id: string;
  displayName: string;
  contactRef: string;
  email?: string;
  userGender: string;
  relationRole: string;
  staffCode?: string;
}
import React, { useEffect, useState } from 'react';
import GlifeGraphicTemplate, {
  GLIFE_MULTI_CONTINENT_NODES,
  glifeEncryptForDb,
} from '../core/GlifeGraphicTemplate';
import {
  AuthTabMode,
  OtpAuditRecord,
  RegisteredMemberProfile,
  UserGroupType,
} from './auth/AuthProfileTypes';
import AuthOtpPanel from './auth/AuthOtpPanel';
import AuthRegisterStepForm from './auth/AuthRegisterStepForm';
import AuthEditMemberPanel from './auth/AuthEditMemberPanel';

interface MemberWithHistory extends RegisteredMemberProfile {
  previousAccounts?: string[];
}

interface Props {
  initialUser?: GlifeSessionUser | null;
  onSuccess?: (u: GlifeSessionUser) => void;
  onCancelEdit?: () => void;
  currentUserId?: string;
  currentStaffId?: string;
  onBackToMimi?: () => void;
  onProfileUpdated?: (profile: RegisteredMemberProfile) => void;
}

export default function AuthProfileModule({
  currentUserId = 'USR-001',
  currentStaffId = 'STAFF-001',
  onSuccess,
  onBackToMimi,
  onProfileUpdated,
}: Props) {
  const [activeTab, setActiveTab] = useState<AuthTabMode>('REGISTER');
  const [region, setRegion] = useState<string>('GLOBAL');
  const [displayName, setDisplayName] = useState<string>('');
  const [accountId, setAccountId] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [userGroup, setUserGroup] = useState<UserGroupType>('GENERAL_FAMILY');

  const [members, setMembers] = useState<MemberWithHistory[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [editDisplayName, setEditDisplayName] = useState<string>('');
  const [newAccountOrPhone, setNewAccountOrPhone] = useState<string>('');
  const [editUserGroup, setEditUserGroup] = useState<UserGroupType>('GENERAL_FAMILY');
  const [subProfileName, setSubProfileName] = useState<string>('');
  const [subProfileRelation, setSubProfileRelation] = useState<string>('ผู้สูงอายุในบ้าน');

  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState<string>('');
  const [otpMessage, setOtpMessage] = useState<string>(
    'กด "ขอรหัส OTP 6 หลัก" แล้วกรอกรหัสเพื่อยืนยันความปลอดภัยค่ะ'
  );
  const [statusBanner, setStatusBanner] = useState<string>(
    'เป็นสมาชิกแล้วห้ามสมัครซ้ำ • เปลี่ยนเบอร์/แก้ไขข้อมูลได้ง่าย'
  );
  const [duplicateAlert, setDuplicateAlert] = useState<string>('');
  const [otpLogs, setOtpLogs] = useState<OtpAuditRecord[]>([]);

  useEffect(() => {
    const active = members.find((m) => m.memberId === selectedMemberId) || members[0];
    if (active) {
      setSelectedMemberId(active.memberId);
      setEditDisplayName(active.displayName);
      setNewAccountOrPhone(active.accountId);
      setEditUserGroup(active.userGroup);
    }
  }, [members, selectedMemberId]);

  const handleRequestOtp = (purpose: OtpAuditRecord['purpose']) => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpMessage(`รหัส OTP 6 หลักสำหรับยืนยัน: ${code}`);
    const enc = glifeEncryptForDb(
      JSON.stringify({ purpose, accountId: accountId || currentUserId, otp: code }),
      { channel: 'GLIFE-OTP-REQUEST', guardToken: 'DORA-GUARD-000.5' }
    );
    setOtpLogs((prev) => [
      {
        otpId: `OTP-${Date.now()}`,
        targetAccount: accountId.trim() || currentUserId,
        purpose,
        channel: 'SMS/APP-OTP',
        verified: false,
        createdAtIso: new Date().toISOString(),
        gpsSixContinentsCount: GLIFE_MULTI_CONTINENT_NODES.length,
        cipherRecord: enc.cipher,
      },
      ...prev,
    ]);
  };

  const verifyOtpCode = (): boolean => {
    if (!generatedOtp) {
      setOtpMessage('กรุณากด "ขอรหัส OTP 6 หลัก" ก่อนนะคะ');
      return false;
    }
    if (otpInput.trim() !== generatedOtp) {
      setOtpMessage('รหัส OTP 6 หลักไม่ถูกต้อง กรุณาตรวจสอบอีกครั้งค่ะ');
      return false;
    }
    return true;
  };

  const findExistingDuplicateMember = (cleanName: string, cleanAcc: string): MemberWithHistory | undefined => {
    const normName = cleanName.trim().toLowerCase();
    const normAcc = cleanAcc.trim().toLowerCase();
    return members.find((m) => {
      const matchName = Boolean(normName) && m.displayName.trim().toLowerCase() === normName;
      const matchCurrentAcc = Boolean(normAcc) && m.accountId.trim().toLowerCase() === normAcc;
      const matchPrevAcc =
        Boolean(normAcc) &&
        Array.isArray(m.previousAccounts) &&
        m.previousAccounts.some((prev) => prev.trim().toLowerCase() === normAcc);
      return matchName || matchCurrentAcc || matchPrevAcc;
    });
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDuplicateAlert('');
    const cleanName = displayName.trim();
    const cleanAcc = accountId.trim();

    if (!cleanName || !cleanAcc) {
      setStatusBanner('กรุณากรอกชื่อที่อยากให้เรียกและเบอร์โทร/บัญชีสมาชิกก่อนนะคะ');
      return;
    }

    // ตรวจสอบว่าเคยเป็นสมาชิกอยู่แล้วหรือไม่ -> ห้ามสมัครซ้ำ
    const existing = findExistingDuplicateMember(cleanName, cleanAcc);
    if (existing) {
      const msg = `บัญชี/ชื่อ "${existing.displayName}" (${existing.accountId}) เคยเป็นสมาชิกในระบบแล้ว — ห้ามสมัครซ้ำค่ะ หากเปลี่ยนเบอร์หรือต้องการแก้ข้อมูล ให้ไปที่แท็บ "แก้ไข / เปลี่ยนเบอร์" ได้เลยค่ะ`;
      setDuplicateAlert(msg);
      setStatusBanner('ตรวจพบสมาชิกเดิม — บล็อกการสมัครซ้ำอัตโนมัติ');
      return;
    }

    if (!verifyOtpCode()) return;

    const nowIso = new Date().toISOString();
    const encProfile = glifeEncryptForDb(
      JSON.stringify({
        displayName: cleanName,
        accountId: cleanAcc,
        region,
        userGroup,
        hasPassword: Boolean(password.trim()),
        createdAt: nowIso,
      }),
      { channel: 'GLIFE-USER-PROFILES', guardToken: 'DORA-GUARD-000.5' }
    );

    const created: MemberWithHistory = {
      memberId: `MBR-${Date.now().toString().slice(-6)}`,
      displayName: cleanName,
      accountId: cleanAcc,
      previousAccounts: [],
      region,
      userGroup,
      otpVerified: true,
      updatedAtIso: nowIso,
      subProfiles: [],
      cipherProfile: encProfile.cipher,
    };

    setMembers((prev) => [created, ...prev]);
    setSelectedMemberId(created.memberId);
    setStatusBanner(`สมัครสมาชิกให้ "${created.displayName}" สำเร็จแล้วค่ะ`);
    setOtpMessage('ยืนยัน OTP 6 หลักเรียบร้อยแล้วค่ะ');
    setGeneratedOtp(null);
    setOtpInput('');
    setPassword('');
    onProfileUpdated?.(created);
        onProfileUpdated?.(created);
    const sessionUser = {
      id: created.memberId,
      displayName: created.displayName,
      contactRef: (created as any).contactRef ?? '',
      email: (created as any).email ?? '',
      userGender: (created as any).userGender ?? '',
      relationRole: (created as any).relationRole ?? '',
      staffCode: (created as any).staffCode ?? '',
    } as GlifeSessionUser;
    onSuccess?.(sessionUser);
};

  const handleEditMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyOtpCode()) return;

    const target = members.find((m) => m.memberId === selectedMemberId) || members[0];
    if (!target) {
      setStatusBanner('ไม่พบบัญชีสมาชิกที่เลือก กรุณาสมัครสมาชิกใหม่ก่อนค่ะ');
      return;
    }

    const nextName = editDisplayName.trim() || target.displayName;
    const nextAcc = newAccountOrPhone.trim() || target.accountId;
    const phoneChanged = nextAcc !== target.accountId;
    const prevList = Array.from(
      new Set([
        ...(target.previousAccounts || []),
        ...(phoneChanged ? [target.accountId] : []),
      ])
    );

    const nextSubList = subProfileName.trim()
      ? [
          {
            subId: `SUB-${Date.now().toString().slice(-5)}`,
            fullName: subProfileName.trim(),
            relation: subProfileRelation,
            groupType: editUserGroup,
          },
          ...target.subProfiles,
        ]
      : target.subProfiles;

    const nowIso = new Date().toISOString();
    const updated: MemberWithHistory = {
      ...target,
      displayName: nextName,
      accountId: nextAcc,
      previousAccounts: prevList,
      userGroup: editUserGroup,
      updatedAtIso: nowIso,
      subProfiles: nextSubList,
    };

    setMembers((prev) => prev.map((m) => (m.memberId === target.memberId ? updated : m)));
    setSubProfileName('');
    setGeneratedOtp(null);
    setOtpInput('');
    setDuplicateAlert('');
    setStatusBanner(
      phoneChanged
        ? `อัปเดตข้อมูลและเปลี่ยนเบอร์เป็น "${nextAcc}" (เก็บเบอร์เดิม ${target.accountId} ไว้แล้ว) เรียบร้อยค่ะ`
        : `บันทึกการแก้ไขข้อมูลของ "${nextName}" เรียบร้อยแล้วค่ะ`
    );
    onProfileUpdated?.(updated);
  };

  const handleRecoverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountId.trim()) {
      setStatusBanner('กรุณากรอกเบอร์โทรหรือรหัสบัญชีที่ต้องการกู้คืนค่ะ');
      return;
    }
    if (!verifyOtpCode()) return;
    setGeneratedOtp(null);
    setOtpInput('');
    setStatusBanner(`ยืนยันตัวตนบัญชี "${accountId.trim()}" สำเร็จแล้วค่ะ`);
  };

  return (
    <GlifeGraphicTemplate
      compactHeader
      meta={{
        moduleId: 'MOD-AUTH-PROFILE-100',
        moduleName: 'G-LIFE • สมัครสมาชิก & แก้ไขข้อมูล',
        userId: currentUserId,
        staffId: currentStaffId,
        areaScope: `GLOBAL -> ${region} -> 6-CONTINENTS`,
        approvalStatus: statusBanner,
        cartoonGuardToken: 'DORA-GUARD-000.5',
      }}
      topRightSlot={
        onBackToMimi ? (
          <button
            type="button"
            onClick={onBackToMimi}
            className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#06C755] hover:bg-[#05b34c] text-white transition"
          >
            กลับหน้ามีมี่
          </button>
        ) : undefined
      }
      footerSlot={`สมาชิกในระบบ: ${members.length} • บันทึก OTP: ${otpLogs.length}`}
    >
      <div className="bg-white text-[#111111] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <div className="font-extrabold text-base text-slate-900">
              บัญชีสมาชิก • กันสมัครซ้ำ • เปลี่ยนเบอร์ง่าย
            </div>
            <div className="text-xs text-slate-500">{statusBanner}</div>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
            ยืนยัน OTP 6 หลัก
          </span>
        </div>

        {duplicateAlert && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900">
            <span className="font-bold">{duplicateAlert}</span>
            <button
              type="button"
              onClick={() => {
                setDuplicateAlert('');
                setActiveTab('EDIT_PROFILE');
              }}
              className="px-3 py-1.5 rounded-full bg-rose-700 text-white font-bold shrink-0"
            >
              ไปหน้าแก้ไข / เปลี่ยนเบอร์
            </button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('REGISTER')}
            className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border transition ${
              activeTab === 'REGISTER'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            สมัครสมาชิกใหม่
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('EDIT_PROFILE')}
            className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border transition ${
              activeTab === 'EDIT_PROFILE'
                ? 'bg-[#06C755] text-white border-[#06C755]'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            แก้ไข / เปลี่ยนเบอร์
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('RECOVER_TRANSFER')}
            className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border transition ${
              activeTab === 'RECOVER_TRANSFER'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            กู้คืน / ย้ายเครื่อง
          </button>
        </div>

        {activeTab === 'REGISTER' && (
          <AuthRegisterStepForm
            region={region}
            onChangeRegion={setRegion}
            displayName={displayName}
            onChangeDisplayName={setDisplayName}
            accountId={accountId}
            onChangeAccountId={setAccountId}
            password={password}
            onChangePassword={setPassword}
            userGroup={userGroup}
            onChangeUserGroup={setUserGroup}
            otpInput={otpInput}
            onChangeOtpInput={setOtpInput}
            generatedOtp={generatedOtp}
            otpMessage={otpMessage}
            onRequestOtp={() => handleRequestOtp('REGISTER')}
            onVerifyAndSubmit={handleRegisterSubmit}
          />
        )}

        {activeTab === 'EDIT_PROFILE' && (
          <AuthEditMemberPanel
            members={members}
            selectedMemberId={selectedMemberId}
            onSelectMemberId={setSelectedMemberId}
            editDisplayName={editDisplayName}
            onChangeEditDisplayName={setEditDisplayName}
            newAccountOrPhone={newAccountOrPhone}
            onChangeNewAccountOrPhone={setNewAccountOrPhone}
            editUserGroup={editUserGroup}
            onChangeEditUserGroup={setEditUserGroup}
            subProfileName={subProfileName}
            onChangeSubProfileName={setSubProfileName}
            subProfileRelation={subProfileRelation}
            onChangeSubProfileRelation={setSubProfileRelation}
            otpInput={otpInput}
            onChangeOtpInput={setOtpInput}
            generatedOtp={generatedOtp}
            otpMessage={otpMessage}
            onRequestOtp={() => handleRequestOtp('EDIT_PROFILE')}
            onSubmitEdit={handleEditMemberSubmit}
          />
        )}

        {activeTab === 'RECOVER_TRANSFER' && (
          <form
            onSubmit={handleRecoverSubmit}
            className="space-y-3.5 p-4 rounded-2xl bg-slate-50 border border-slate-200"
          >
            <div className="text-sm font-extrabold text-slate-900">
              กู้คืนบัญชีหรือย้ายเครื่องใช้งาน
            </div>
            <input
              type="text"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              placeholder="กรอกเบอร์โทรหรือรหัสบัญชีเดิม..."
              className="w-full min-h-[48px] px-4 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 outline-none focus:border-[#06C755]"
            />
            <AuthOtpPanel
              otpInput={otpInput}
              onChangeOtpInput={setOtpInput}
              generatedOtp={generatedOtp}
              otpMessage={otpMessage}
              submitLabel="ยืนยัน OTP & กู้คืนบัญชี"
              onRequestOtp={() => handleRequestOtp('RECOVER_TRANSFER')}
            />
          </form>
        )}

        {members.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
            <div className="text-xs font-extrabold text-emerald-950">
              รายชื่อสมาชิกในระบบ ({members.length} รายการ)
            </div>
            {members.map((m) => (
              <div
                key={m.memberId}
                className="p-2.5 rounded-xl bg-white border border-emerald-100 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-extrabold text-slate-900">{m.displayName}</span>{' '}
                  <span className="text-slate-600">• เบอร์/บัญชี: {m.accountId}</span>
                  {m.previousAccounts && m.previousAccounts.length > 0 && (
                    <div className="text-[11px] text-amber-800 mt-0.5">
                      ประวัติเบอร์เดิม: {m.previousAccounts.join(', ')}
                    </div>
                  )}
                  {m.subProfiles.length > 0 && (
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      คนในบ้าน/ผู้ดูแล: {m.subProfiles.map((s) => `${s.fullName} [${s.relation}]`).join(', ')}
                    </div>
                  )}
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-bold">
                  ยืนยัน OTP แล้ว
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </GlifeGraphicTemplate>
  );
}
