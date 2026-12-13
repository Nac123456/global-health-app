'use client';

export interface GlifeAuthProfileRecord {
  glife_primary_key: string;
  glife_uid: string;
  glife_country_code: string;
  glife_account_handle: string;
  glife_display_name: string;
  glife_sub_profile_name: string;
  glife_care_group: string;
  glife_otp_verified_at: string;
  glife_nodes6_ref: string[];
  glife_cipher_record: string;
}

export interface GlifeOtpAuditEntry {
  log_id: string;
  glife_primary_key: string;
  action_type: 'REGISTER' | 'PROFILE_UPDATE' | 'RECOVER_ACCOUNT' | 'TRANSFER_QR';
  otp_verified: boolean;
  timestamp_iso: string;
  nodes6_ref: string[];
  cipher_payload: string;
}

export type LineSubScreen =
  | 'SETTINGS_HOME'
  | 'ACCOUNT_REGISTER_OTP'
  | 'PROFILE_EDIT_OTP'
  | 'SUB_PROFILE'
  | 'FRIENDS_SETTINGS'
  | 'TRANSFER_QR'
  | 'PRIVACY_CENTER';

export const COUNTRIES_LIST = [
  { code: 'GLOBAL', label: 'ทุกประเทศทั่วโลก (Global)' },
  { code: 'TH', label: 'ประเทศไทย (Thailand)' },
  { code: 'JP', label: 'ญี่ปุ่น (Japan)' },
  { code: 'KR', label: 'เกาหลีใต้ (South Korea)' },
  { code: 'CN', label: 'จีน (China)' },
  { code: 'SG', label: 'สิงคโปร์ (Singapore)' },
  { code: 'US', label: 'สหรัฐอเมริกา (United States)' },
  { code: 'DE', label: 'เยอรมนี (Germany)' },
  { code: 'AU', label: 'ออสเตรเลีย (Australia)' },
];

export const CARE_GROUPS = [
  { id: 'general', label: 'ทั่วไป / เด็ก / ครอบครัว' },
  { id: 'senior', label: 'ผู้สูงอายุ' },
  { id: 'bedridden', label: 'ผู้ป่วยติดเตียง / ผู้ดูแล' },
  { id: 'hearing_speech', label: 'การได้ยิน / การพูด' },
  { id: 'vision', label: 'การมองเห็น / อ่านออกเสียง' },
];
