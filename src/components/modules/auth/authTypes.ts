export interface GlifeSessionUser {
  id: string;
  displayName: string;
  contactRef: string;
  email?: string;
  userGender: string;
  relationRole: string;
  staffCode?: string;
}

export const DIAL_CODES = [
  { code: '+66', label: '🇹🇭 +66 (TH)' },
  { code: '+856', label: '🇱🇦 +856 (LA)' },
  { code: '+855', label: '🇰🇭 +855 (KH)' },
  { code: '+95', label: '🇲🇲 +95 (MM)' },
  { code: '+84', label: '🇻🇳 +84 (VN)' },
  { code: '+60', label: '🇲🇾 +60 (MY)' },
  { code: '+65', label: '🇸🇬 +65 (SG)' },
  { code: '+81', label: '🇯🇵 +81 (JP)' },
  { code: '+82', label: '🇰🇷 +82 (KR)' },
  { code: '+86', label: '🇨🇳 +86 (CN)' },
  { code: '+1', label: '🇺🇸 +1 (US/CA)' },
  { code: '+44', label: '🇬🇧 +44 (UK)' },
];
