'use client';

export type AuthTabMode = 'REGISTER' | 'EDIT_PROFILE' | 'RECOVER_TRANSFER';

export type UserGroupType =
  | 'GENERAL_FAMILY'
  | 'CHILD_YOUTH'
  | 'ELDERLY_VULNERABLE';

export interface SubProfileItem {
  subId: string;
  fullName: string;
  relation: string;
  groupType: UserGroupType;
}

export interface RegisteredMemberProfile {
  memberId: string;
  displayName: string;
  accountId: string;
  previousAccounts?: string[];
  region: string;
  userGroup: UserGroupType;
  otpVerified: boolean;
  updatedAtIso: string;
  subProfiles: SubProfileItem[];
  cipherProfile: string;
}

export interface OtpAuditRecord {
  otpId: string;
  targetAccount: string;
  purpose: AuthTabMode;
  channel: string;
  verified: boolean;
  createdAtIso: string;
  gpsSixContinentsCount: number;
  cipherRecord: string;
}
