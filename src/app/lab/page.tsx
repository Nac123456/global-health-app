'use client';

import React, { useEffect, useState } from 'react';
import AccessibilityHelper from '@/components/AccessibilityHelper';
import GlobalAiClassroom from '@/components/GlobalAiClassroom';
import GlobalEmergencyHub from '@/components/GlobalEmergencyHub';
import OwnerSecurityVault from '@/components/OwnerSecurityVault';
import Patient360Explorer from '@/components/Patient360Explorer';
import { getAllSixLocationSources } from '@/lib/glife-geo-router';


interface ScreeningItem {
  id: string;
  symptom_input: string;
  ai_summary: string;
  severity_level: string;
  created_at: string;
}

interface SosItem {
  id: string;
  status: string;
  note: string | null;
  created_at: string;
}

interface MemberRecord {
  id: string;
  phone_or_ref: string;
  display_name: string | null;
  email: string | null;
  passport_no: string | null;
  national_id_masked: string | null;
  is_phone_verified: boolean | null;
  updated_at: string;
}

interface HierarchyRecord {
  id: number;
  world_name: string;
  continent_name: string;
  country_name: string;
  province_name: string | null;
  district_name: string | null;
  subdistrict_name: string | null;
  village_name: string | null;
  moo_no: string | null;
  division_name: string | null;
  department_name: string | null;
  created_at: string;
}

interface AuditItem {
  id: number;
  actor_ref: string | null;
  event_name: string;
  table_name: string;
  record_id: string | null;
  menu_key?: string | null;
  menu_label?: string | null;
  action_type?: string | null;
  hierarchy_path?: string | null;
  before_data?: Record<string, unknown> | null;
  after_data?: Record<string, unknown> | null;
  payload?: Record<string, unknown> | null;
  recorded_at: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'mimi';
  text: string;
  time: string;
}

type MenuTabKey = 'home' | 'member' | 'mimi' | 'hierarchy';
type RelationRole = 'sibling' | 'friend' | 'lover' | 'parent';

const RELATION_OPTIONS: { key: RelationRole; label: string }[] = [
  { key: 'sibling', label: 'พี่ / น้อง' },
  { key: 'friend', label: 'เพื่อน' },
  { key: 'lover', label: 'แฟน / คนรัก' },
  { key: 'parent', label: 'พ่อ / แม่' },
];

const COUNTRY_DIAL_CODES = [
  { code: '+66', label: 'ไทย (+66)' },
  { code: '+1', label: 'US/CA (+1)' },
  { code: '+856', label: 'ลาว (+856)' },
  { code: '+855', label: 'กัมพูชา (+855)' },
  { code: '+95', label: 'เมียนมา (+95)' },
  { code: '+81', label: 'ญี่ปุ่น (+81)' },
  { code: '+82', label: 'เกาหลีใต้ (+82)' },
  { code: '+86', label: 'จีน (+86)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+61', label: 'ออสเตรเลีย (+61)' },
];

function normalizeGlobalPhone(dialCode: string, rawPhone: string): string {
  const trimmed = rawPhone.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('+')) return trimmed.replace(/\s+/g, '');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return trimmed;
  if (dialCode === '+66' && digits.startsWith('0')) {
    return `+66${digits.slice(1)}`;
  }
  return `${dialCode}${digits}`;
}

export default function GLifeHomePage() {
  const [activeTab, setActiveTab] = useState<MenuTabKey>('member');
  const [highlightedRecordId, setHighlightedRecordId] = useState<string>('');
  const [inspectedLog, setInspectedLog] = useState<AuditItem | null>(null);

  const [phoneOrRef, setPhoneOrRef] = useState('');
  const [symptom, setSymptom] = useState('');
  const [sosNote, setSosNote] = useState('');
  const [aiResult, setAiResult] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [loadingScreen, setLoadingScreen] = useState(false);
  const [loadingSos, setLoadingSos] = useState(false);

  const [worldName, setWorldName] = useState('World');
  const [continentName, setContinentName] = useState('Asia');
  const [countryName, setCountryName] = useState('Thailand');
  const [provinceName, setProvinceName] = useState('Si Sa Ket');
  const [districtName, setDistrictName] = useState('Mueang Si Sa Ket');
  const [subdistrictName, setSubdistrictName] = useState('Mueang Nuea');
  const [villageName, setVillageName] = useState('');
  const [mooNo, setMooNo] = useState('');
  const [divisionName, setDivisionName] = useState('');
  const [departmentName, setDepartmentName] = useState('');
  const [preferredLang, setPreferredLang] = useState('th');
  const [hierarchyMsg, setHierarchyMsg] = useState('');
  const [hierarchyLoading, setHierarchyLoading] = useState(false);

  const [screenings, setScreenings] = useState<ScreeningItem[]>([]);
  const [sosList, setSosList] = useState<SosItem[]>([]);
  const [audits, setAudits] = useState<AuditItem[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [hierarchies, setHierarchies] = useState<HierarchyRecord[]>([]);

  const [isInstalledAppSession, setIsInstalledAppSession] = useState(false);
  const [dialCode, setDialCode] = useState('+66');
  const [devicePhone, setDevicePhone] = useState('');
  const [deviceEmail, setDeviceEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [userGender, setUserGender] = useState<'male' | 'female'>('male');
  const [selectedAiProvider, setSelectedAiProvider] = useState<string>('auto');
  const [mimiGender] = useState<'female'>('female');
  const [relationRole, setRelationRole] = useState<RelationRole>('friend');
  const [autoSpeakMimi, setAutoSpeakMimi] = useState(true);
  const [docFullName, setDocFullName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [passportNo, setPassportNo] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState('');
  const [fetchChallengeToken, setFetchChallengeToken] = useState('');
  const [awaitingFetchOtp, setAwaitingFetchOtp] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [authMsg, setAuthMsg] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [userAgeGroup, setUserAgeGroup] = useState<'child' | 'adult' | 'elderly'>('adult');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryNewPhone, setRecoveryNewPhone] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [recoveryMsg, setRecoveryMsg] = useState('');
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveredHistory, setRecoveredHistory] = useState<ScreeningItem[]>([]);

  const [lookupInput, setLookupInput] = useState('');
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassport, setEditPassport] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);

  const [mimiInput, setMimiInput] = useState('');
  const [mimiLoading, setMimiLoading] = useState(false);
  const [mimiMessages, setMimiMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-mimi',
      role: 'mimi',
      text: 'สวัสดีค่ะ มีมี่พร้อมดูแลและพูดคุยกับคุณแล้วนะคะ วันนี้มีอาการไม่สบายตรงไหน หรืออยากเล่าเรื่องสุขภาพอะไรให้มีมี่ฟังไหมคะ?',
      //time: new Date().toLocaleTimeString('th-TH'),
      time: '',
    },
  ]);

  const formattedRegPhone = normalizeGlobalPhone(dialCode, regPhone);

    const speakMimiText = (text: string) => {
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = preferredLang === 'en' ? 'en-US' : 'th-TH';

      const wantFemaleVoice = userGender === 'male';

      if (userAgeGroup === 'elderly') {
        utterance.rate = 0.85;
        utterance.pitch = wantFemaleVoice ? 1.15 : 0.92;
      } else if (userAgeGroup === 'child') {
        utterance.rate = 1.05;
        utterance.pitch = wantFemaleVoice ? 1.35 : 1.05;
      } else {
        utterance.rate = 1.0;
        utterance.pitch = wantFemaleVoice ? 1.25 : 0.88;
      }

      const voices = window.speechSynthesis.getVoices();
      const thVoices = voices.filter((v) => v.lang.startsWith('th'));

      const selectedVoice = wantFemaleVoice
        ? thVoices.find((v) => /premwadee|achara|female|woman|girl/i.test(v.name)) || thVoices[0]
        : thVoices.find((v) => /pattara|niwat|male|man|boy/i.test(v.name)) || thVoices[0];

      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }

      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech synthesis error
    }
  };

  const stopMimiSpeech = () => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  };

  const loadLogs = async () => {
    try {
      const res = await fetch('/api/logs');
      const data = await res.json();
      if (data.ok) {
        setScreenings(data.screenings || []);
        setSosList(data.sosList || []);
        setAudits(data.audits || []);
        setMembers(data.users || []);
        setHierarchies(data.hierarchies || []);
      }
    } catch {
      // ignore refresh error
    }
  };

    useEffect(() => {
    setMimiMessages((prev) =>
      prev.map((m) =>
        m.id === 'welcome-mimi' && !m.time
          ? { ...m, time: new Date().toLocaleTimeString('th-TH') }
          : m
      )
    );
    loadLogs();
    try {
      const browserLang = navigator.language?.toLowerCase() || 'th';
      if (browserLang.startsWith('en')) setPreferredLang('en');
      else if (browserLang.startsWith('lo')) setPreferredLang('lo');
      else if (browserLang.startsWith('ja')) setPreferredLang('ja');
      else setPreferredLang('th');

      const params = new URLSearchParams(window.location.search);
      const fromApp = params.get('app_device') === '1';
      const qPhone = (params.get('device_phone') || '').trim();
      const qEmail = (params.get('device_email') || '').trim();
      if (fromApp || qPhone || qEmail) {
        setIsInstalledAppSession(true);
        if (qPhone) {
          setDevicePhone(qPhone);
          setRegPhone(qPhone);
        }
        if (qEmail) {
          setDeviceEmail(qEmail);
          setRegEmail(qEmail);
          setRecoveryEmail(qEmail);
        }
        setAuthMsg(
          `ตรวจพบการเปิดจากแอปบนเครื่องนี้ ระบบดึงเบอร์ ${qPhone || '-'} และอีเมล ${qEmail || '-'} มาเติมให้พร้อมสมัครทันทีครับ`
        );
      }
    } catch {
      // ignore URL parse error
    }
  }, []);


  const handleGoToMimiWithContext = async (contextNote?: string) => {
    setActiveTab('mimi');
    const userLabel = regName.trim() || docFullName.trim() || 'คุณ';
    const relLabel = RELATION_OPTIONS.find((r) => r.key === relationRole)?.label || 'เพื่อน';
    const greetingText =
      contextNote ||
      `สวัสดีค่ะคุณ${userLabel} มีมี่เป็นโทนเสียงผู้หญิงพร้อมคุยแบบ "${relLabel}" แล้วนะคะ วันนี้มีอะไรให้มีมี่ช่วยดูแลหรือเล่าให้ฟังไหมคะ?`;

    setMimiMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.text === greetingText) return prev;
      return [
        ...prev,
        {
          id: `m-handover-${Date.now()}`,
          role: 'mimi',
          text: greetingText,
          time: new Date().toLocaleTimeString('th-TH'),
        },
      ];
    });
    if (autoSpeakMimi) {
      speakMimiText(greetingText);
    }
  };

  const handleSimulateInstalledAppPrefill = () => {
    const samplePhone = devicePhone.trim() || '0826989197';
    const sampleEmail = deviceEmail.trim() || 'nac.ubn@gmail.com';
    setIsInstalledAppSession(true);
    setDevicePhone(samplePhone);
    setDeviceEmail(sampleEmail);
    setRegPhone(samplePhone);
    setRegEmail(sampleEmail);
    setRecoveryEmail(sampleEmail);
    setAwaitingFetchOtp(false);
    setAuthMsg(
      `จำลองการเปิดจากแอปบนเครื่องนี้: ดึงเบอร์มือถือ ${samplePhone} และอีเมล ${sampleEmail} จากเครื่องมาใส่ให้แล้วครับ (หากมือถือหาย/เปลี่ยนเบอร์ สามารถใช้อีเมลยืนยันแทนได้เลย)`
    );
  };

  const handleSendRecoveryEmailCode = async () => {
    if (!recoveryEmail.trim()) {
      setRecoveryMsg('กรุณากรอกอีเมลที่ผูกกับบัญชีเดิมก่อนครับ');
      return;
    }
    setRecoveryLoading(true);
    setRecoveryMsg('');
    try {
      const geoBundle = await getAllSixLocationSources();
      const coords = geoBundle.primary ? { lat: geoBundle.primary.lat, lng: geoBundle.primary.lng } : null;
      const targetNewPhone = normalizeGlobalPhone(dialCode, recoveryNewPhone);
      const res = await fetch('/api/auth/email-recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step: 'send_code',
          email: recoveryEmail.trim(),
          newPhone: targetNewPhone,
          lat: coords.lat,
          lng: coords.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRecoveryMsg(data.error || 'ส่งรหัสยืนยันทางอีเมลไม่สำเร็จ');
      } else {
        setRecoveryToken(data.challengeToken || '');
        setRecoveryCode(data.verifyCode || '');
        setRecoveryMsg(`${data.message} (รหัสยืนยันทางอีเมลสำหรับทดสอบ: ${data.verifyCode})`);
        await loadLogs();
      }
    } catch {
      setRecoveryMsg('เกิดข้อผิดพลาดในการส่งรหัสทางอีเมล');
    } finally {
      setRecoveryLoading(false);
    }
  };

  const handleVerifyRecoveryEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryEmail.trim() || !recoveryCode.trim()) {
      setRecoveryMsg('กรุณากรอกอีเมลและรหัสยืนยัน 6 หลักทางอีเมลครับ');
      return;
    }
    setRecoveryLoading(true);
    setRecoveryMsg('');
    try {
      const geoBundle = await getAllSixLocationSources();
      const coords = geoBundle.primary ? { lat: geoBundle.primary.lat, lng: geoBundle.primary.lng } : null;
      const targetNewPhone = normalizeGlobalPhone(dialCode, recoveryNewPhone);
      const res = await fetch('/api/auth/email-recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step: 'verify_recover',
          email: recoveryEmail.trim(),
          newPhone: targetNewPhone,
          verifyCode: recoveryCode.trim(),
          challengeToken: recoveryToken,
          lat: coords.lat,
          lng: coords.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRecoveryMsg(data.error || 'ยืนยันอีเมลเพื่อกู้บัญชีไม่สำเร็จ');
      } else if (data.user) {
        setIsVerified(true);
        setRegPhone(data.user.phone_or_ref || '');
        setRegEmail(data.user.email || '');
        setRegName(data.user.display_name || '');
        setDocFullName(data.user.doc_full_name || data.user.display_name || '');
        setPassportNo(data.user.passport_no || '');
        setHighlightedRecordId(String(data.user.id));
        const historyRows = (data.pastRecords || []) as ScreeningItem[];
        setRecoveredHistory(historyRows);
        setRecoveryMsg(data.message || 'กู้คืนบัญชีและทำงานต่อเนื่องสำเร็จแล้วครับ');
        await loadLogs();
      }
    } catch {
      setRecoveryMsg('เกิดข้อผิดพลาดในการยืนยันอีเมล');
    } finally {
      setRecoveryLoading(false);
    }
  };

  const resolveMenuKey = (log: AuditItem): MenuTabKey => {
    const rawKey = log.menu_key || String(log.payload?.menu_key || '');
    if (rawKey === 'member' || log.table_name === 'glife_users') return 'member';
    if (rawKey === 'mimi') return 'mimi';
    if (rawKey === 'hierarchy' || log.table_name === 'glife_geo_org_hierarchy') return 'hierarchy';
    return 'home';
  };

  const handleJumpToEditedMenuTable = (log: AuditItem) => {
    const targetMenu = resolveMenuKey(log);
    setActiveTab(targetMenu);
    setHighlightedRecordId(log.record_id ? String(log.record_id) : '');
    setInspectedLog(log);
    setStatusMsg(
      `เปิดหน้าเมนู "${log.menu_label || targetMenu}" เพื่อตรวจสอบในตาราง ${log.table_name}${
        log.record_id ? ` (Record ID: ${log.record_id})` : ''
      }`
    );
  };

  const getCurrentCoords = (): Promise<{ lat?: number; lng?: number }> =>
    new Promise((resolve) => {
      if (!navigator.geolocation) return resolve({});
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve({}),
        { timeout: 5000 }
      );
    });

  const handleSaveHierarchy = async (e: React.FormEvent) => {
    e.preventDefault();
    setHierarchyLoading(true);
    setHierarchyMsg('');
    try {
      const res = await fetch('/api/hierarchy/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorRef: formattedRegPhone || regEmail.trim() || 'GLOBAL_ADMIN',
          worldName,
          continentName,
          countryName,
          provinceName,
          districtName,
          subdistrictName,
          villageName,
          mooNo,
          divisionName,
          departmentName,
          preferredLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setHierarchyMsg(data.error || 'บันทึกโครงสร้างลำดับชั้นไม่สำเร็จ');
      } else {
        setHierarchyMsg(data.message || 'บันทึกโครงสร้างระดับโลกเรียบร้อยแล้วครับ');
        await loadLogs();
      }
    } catch {
      setHierarchyMsg('เกิดข้อผิดพลาดในการบันทึกโครงสร้างลำดับชั้น');
    } finally {
      setHierarchyLoading(false);
    }
  };

  const handleSendFetchOtp = async () => {
    if (!formattedRegPhone) {
      setAuthMsg('กรุณากรอกเบอร์โทรศัพท์มือถือก่อนกดส่ง OTP เพื่อดึงข้อมูลครับ');
      return;
    }
    setAuthLoading(true);
    setAuthMsg('');
    try {
      const res = await fetch('/api/auth/phone-autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step: 'send_otp',
          phone: formattedRegPhone,
          devicePhone: normalizeGlobalPhone(dialCode, devicePhone),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthMsg(data.error || 'ส่งรหัส OTP ไม่สำเร็จ');
      } else {
        setFetchChallengeToken(data.challengeToken || '');
        setPreviewOtp(data.otpCode || '');
        setOtpCode('');
        setAwaitingFetchOtp(true);
        setAuthMsg(`${data.message} (รหัส OTP สำหรับทดสอบ: ${data.otpCode})`);
        await loadLogs();
      }
    } catch {
      setAuthMsg('เกิดข้อผิดพลาดในการส่งรหัส OTP');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleConfirmFetchWithOtp = async () => {
    if (!formattedRegPhone || !otpCode.trim()) {
      setAuthMsg('กรุณากรอกรหัส OTP 6 หลักที่ส่งไปยังเบอร์มือถือก่อนดึงข้อมูลครับ');
      return;
    }
    setAuthLoading(true);
    setAuthMsg('');
    try {
      const res = await fetch('/api/auth/phone-autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step: 'verify_fetch',
          phone: formattedRegPhone,
          otpCode: otpCode.trim(),
          challengeToken: fetchChallengeToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthMsg(data.error || 'ยืนยัน OTP เพื่อดึงข้อมูลไม่สำเร็จ');
      } else if (data.profile) {
        setRegName(data.profile.displayName || '');
        setDocFullName(data.profile.docFullName || '');
        setRegEmail(data.profile.email || '');
        setPassportNo(data.profile.passportNo || '');
        if (data.profile.countryName) setCountryName(data.profile.countryName);
        if (data.profile.provinceName) setProvinceName(data.profile.provinceName);
        if (data.profile.districtName) setDistrictName(data.profile.districtName);
        if (data.profile.subdistrictName) setSubdistrictName(data.profile.subdistrictName);
        if (data.profile.villageName) setVillageName(data.profile.villageName);
        if (data.profile.mooNo) setMooNo(data.profile.mooNo);
        if (data.profile.divisionName) setDivisionName(data.profile.divisionName);
        if (data.profile.departmentName) setDepartmentName(data.profile.departmentName);
        setIsVerified(Boolean(data.profile.isPhoneVerified));
        setAwaitingFetchOtp(false);
        setAuthMsg(data.message || 'ยืนยัน OTP และดึงข้อมูลเรียบร้อยแล้วครับ');
        await loadLogs();
      }
    } catch {
      setAuthMsg('เกิดข้อผิดพลาดในการยืนยัน OTP เพื่อดึงข้อมูล');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleFetchFromEmail = async () => {
    if (!regEmail.trim()) {
      setAuthMsg('กรุณากรอกอีเมลก่อนกด "ดึงข้อมูลจากอีเมล" ครับ');
      return;
    }
    setAuthLoading(true);
    setAuthMsg('');
    try {
      const res = await fetch('/api/auth/email-autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: regEmail.trim(),
          phone: formattedRegPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthMsg(data.error || 'ไม่สามารถดึงข้อมูลจากอีเมลได้');
      } else if (data.profile) {
        if (data.source !== 'blocked_other_user') {
          if (data.profile.displayName) setRegName(data.profile.displayName);
          if (data.profile.docFullName) setDocFullName(data.profile.docFullName);
          if (data.profile.phone && !regPhone.trim()) setRegPhone(data.profile.phone);
          if (data.profile.passportNo) setPassportNo(data.profile.passportNo);
        } else {
          setRecoveryEmail(regEmail.trim());
          if (regPhone.trim()) setRecoveryNewPhone(regPhone.trim());
        }
        setIsVerified(Boolean(data.isMatchedVerified));
        setAuthMsg(data.message || 'ดึงข้อมูลจากอีเมลเรียบร้อยแล้วครับ');
        await loadLogs();
      }
    } catch {
      setAuthMsg('เกิดข้อผิดพลาดในการดึงข้อมูลจากอีเมล');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    if (!formattedRegPhone) {
      setAuthMsg('กรุณากรอกเบอร์มือถือเพื่อรับรหัสยืนยันตัวตนครับ');
      return;
    }
    setAuthLoading(true);
    setAuthMsg('');
    try {
      const geoBundle = await getAllSixLocationSources();
      const coords = geoBundle.primary ? { lat: geoBundle.primary.lat, lng: geoBundle.primary.lng } : null;
      const res = await fetch('/api/auth/register-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_otp',
          phone: formattedRegPhone,
          displayName: regName.trim(),
          email: regEmail.trim(),
          userGender,
          mimiGender,
          docFullName: docFullName.trim() || regName.trim(),
          nationalId: nationalId.trim(),
          passportNo: passportNo.trim(),
          worldName,
          continentName,
          countryName,
          provinceName,
          districtName,
          subdistrictName,
          villageName,
          mooNo,
          divisionName,
          departmentName,
          lat: coords.lat,
          lng: coords.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthMsg(data.error || 'ส่งรหัสยืนยันไม่สำเร็จ');
      } else {
        setPreviewOtp(data.otpCode || '');
        setOtpCode(data.otpCode || '');
        setAuthMsg(`${data.message} (รหัสยืนยัน: ${data.otpCode})`);
        await loadLogs();
      }
    } catch {
      setAuthMsg('เกิดข้อผิดพลาดในการส่งรหัสยืนยัน');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formattedRegPhone || !otpCode.trim()) {
      setAuthMsg('กรุณากรอกเบอร์มือถือและรหัสยืนยัน 6 หลักครับ');
      return;
    }
    setAuthLoading(true);
    setAuthMsg('');
    try {
      const geoBundle = await getAllSixLocationSources();
      const coords = geoBundle.primary ? { lat: geoBundle.primary.lat, lng: geoBundle.primary.lng } : null;
      const res = await fetch('/api/auth/register-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          phone: formattedRegPhone,
          displayName: regName.trim(),
          email: regEmail.trim(),
          userGender,
          mimiGender,
          docFullName: docFullName.trim() || regName.trim(),
          nationalId: nationalId.trim(),
          passportNo: passportNo.trim(),
          worldName,
          continentName,
          countryName,
          provinceName,
          districtName,
          subdistrictName,
          villageName,
          mooNo,
          divisionName,
          departmentName,
          otpCode: otpCode.trim(),
          lat: coords.lat,
          lng: coords.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthMsg(data.error || 'ยืนยันตัวตนไม่สำเร็จ');
      } else {
        setIsVerified(true);
        setAwaitingFetchOtp(false);
        if (!devicePhone.trim()) setDevicePhone(formattedRegPhone);
        if (!deviceEmail.trim() && regEmail.trim()) setDeviceEmail(regEmail.trim());
        setHighlightedRecordId(data.user?.id ? String(data.user.id) : '');
        setAuthMsg(data.message || 'ยืนยันตัวตนและสมัครสมาชิกสำเร็จเรียบร้อยแล้ว');
        if (!lookupInput) setLookupInput(formattedRegPhone || regEmail.trim());
        await loadLogs();
      }
    } catch {
      setAuthMsg('เกิดข้อผิดพลาดในการยืนยันตัวตน');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLookupProfile = async () => {
    if (!lookupInput.trim()) {
      setProfileMsg('กรุณาพิมพ์อีเมลหรือเบอร์มือถือที่ต้องการค้นหาก่อนครับ');
      return;
    }
    setProfileLoading(true);
    setProfileMsg('');
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'lookup',
          lookupValue: lookupInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileMsg(data.error || 'ไม่พบข้อมูลสมาชิก');
      } else if (data.user) {
        setHighlightedRecordId(data.user.id ? String(data.user.id) : '');
        setEditName(data.user.display_name || '');
        setEditPhone(data.user.phone_or_ref || '');
        setEditEmail(data.user.email || '');
        setEditPassport(data.user.passport_no || '');
        setProfileMsg('โหลดข้อมูลสมาชิกสำเร็จ สามารถแก้ไขข้อมูลด้านล่างได้เลยครับ');
      }
    } catch {
      setProfileMsg('เกิดข้อผิดพลาดในการค้นหาข้อมูล');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const keyToUse = lookupInput.trim() || editEmail.trim() || editPhone.trim();
    if (!keyToUse) {
      setProfileMsg('กรุณาระบุอีเมลหรือเบอร์มือถือเพื่อบันทึกการแก้ไขครับ');
      return;
    }
    setProfileLoading(true);
    setProfileMsg('');
    try {
      const geoBundle = await getAllSixLocationSources();
      const coords = geoBundle.primary ? { lat: geoBundle.primary.lat, lng: geoBundle.primary.lng } : null;
      const res = await fetch('/api/auth/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'update',
          lookupValue: keyToUse,
          newDisplayName: editName.trim(),
          newPhone: editPhone.trim(),
          newEmail: editEmail.trim(),
          newPassportNo: editPassport.trim(),
          lat: coords.lat,
          lng: coords.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileMsg(data.error || 'บันทึกการแก้ไขไม่สำเร็จ');
      } else {
        setHighlightedRecordId(data.user?.id ? String(data.user.id) : '');
        setProfileMsg(`${data.message} (อัปเดตข้อมูลและบันทึก Audit Trail แล้ว)`);
        if (data.user?.phone_or_ref) setRegPhone(data.user.phone_or_ref);
        if (data.user?.email) setRegEmail(data.user.email);
        if (data.user?.display_name) setRegName(data.user.display_name);
        await loadLogs();
      }
    } catch {
      setProfileMsg('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleScreenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!symptom.trim()) return;
    setLoadingScreen(true);
    setStatusMsg('');
    try {
      const geoBundle = await getAllSixLocationSources();
      const coords = geoBundle.primary ? { lat: geoBundle.primary.lat, lng: geoBundle.primary.lng } : null;
      const res = await fetch('/api/screen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneOrRef: phoneOrRef.trim() || formattedRegPhone || regEmail.trim() || 'FREE_USER',
          symptom: symptom.trim(),
          lat: coords.lat,
          lng: coords.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'คัดกรองไม่สำเร็จ');
      } else {
        setAiResult(data.aiSummary || '');
        setHighlightedRecordId(data.record?.id ? String(data.record.id) : '');
        setStatusMsg('บันทึกประวัติการคัดกรองและ Audit Log ลงฐานข้อมูลเรียบร้อยแล้ว');
        setSymptom('');
        await loadLogs();
      }
    } catch {
      setStatusMsg('เกิดข้อผิดพลาดในการเชื่อมต่อ API');
    } finally {
      setLoadingScreen(false);
    }
  };

  const handleSosTrigger = async () => {
    setLoadingSos(true);
    setStatusMsg('');
    try {
      const geoBundle = await getAllSixLocationSources();
      const coords = geoBundle.primary ? { lat: geoBundle.primary.lat, lng: geoBundle.primary.lng } : null;
      const lat = coords.lat ?? 15.1186;
      const lng = coords.lng ?? 104.322;
      const res = await fetch('/api/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneOrRef: phoneOrRef.trim() || formattedRegPhone || regEmail.trim() || 'FREE_USER',
          lat,
          lng,
          note: sosNote.trim() || 'ขอความช่วยเหลือฉุกเฉิน',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'ส่งสัญญาณฉุกเฉินไม่สำเร็จ');
      } else {
        setHighlightedRecordId(data.sos?.id ? String(data.sos.id) : '');
        setStatusMsg(`บันทึกเคสฉุกเฉิน SOS เรียบร้อย (พิกัด ${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        setSosNote('');
        await loadLogs();
      }
    } catch {
      setStatusMsg('เกิดข้อผิดพลาดในการส่งสัญญาณ SOS');
    } finally {
      setLoadingSos(false);
    }
  };

  const sendMimiMessage = async (customText?: string) => {
    const textToSend = (customText ?? mimiInput).trim();
    if (!textToSend) return;

    const nowTime = new Date().toLocaleTimeString('th-TH');
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: textToSend,
      time: nowTime,
    };

    const nextHistory = [...mimiMessages, userMsg];
    setMimiMessages(nextHistory);
    if (!customText) setMimiInput('');
    setMimiLoading(true);

    try {
      const geoBundle = await getAllSixLocationSources();
      const coords = geoBundle.primary ? { lat: geoBundle.primary.lat, lng: geoBundle.primary.lng } : null;
      const res = await fetch('/api/mimi/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorRef: formattedRegPhone || regEmail.trim() || phoneOrRef.trim() || 'FREE_USER',
          preferredProvider: selectedAiProvider,
          geoSources: geoBundle.allSources,
          geoPrimarySource: geoBundle.primary?.source || 'NONE',
          relationRole,
          userGender,
          mimiGender,
          message: textToSend,
          history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          lat: coords.lat,
          lng: coords.lng,
        }),
      });
      const data = await res.json();
      const providerBadge = data.provider && data.provider !== 'System' ? `\n\n🤖 [ตอบโดย: ${data.provider}]` : '';
      const replyText = res.ok && data.reply ? ` ${data.reply}${providerBadge} ` : data.error || 'มีมี่รับฟังอยู่นะคะ ลองเล่าอาการให้มีมี่ฟังอีกครั้งได้เลยค่ะ';

      setMimiMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now() + 1}`,
          role: 'mimi',
          text: replyText,
          time: new Date().toLocaleTimeString('th-TH'),
        },
      ]);
      if (autoSpeakMimi) {
        speakMimiText(replyText);
      }
      await loadLogs();
    } catch {
      setMimiMessages((prev) => [
        ...prev,
        {
          id: `m-err-${Date.now() + 1}`,
          role: 'mimi',
          text: 'ขออภัยค่ะ ตอนนี้การเชื่อมต่อขัดข้องชั่วคราว ลองส่งข้อความให้มีมี่อีกครั้งนะคะ',
          time: new Date().toLocaleTimeString('th-TH'),
        },
      ]);
    } finally {
      setMimiLoading(false);
    }
  };

  const normalizedDevicePhone = normalizeGlobalPhone(dialCode, devicePhone);
  const phoneMismatchWithDevice =
    Boolean(normalizedDevicePhone && formattedRegPhone && normalizedDevicePhone !== formattedRegPhone);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-emerald-400">G-LIFE Global Healthcare Platform</h1>
            <p className="text-xs sm:text-sm text-slate-400">
              โลก → ทวีป → ประเทศ → จังหวัด → อำเภอ → ตำบล → หมู่บ้าน → หมู่ → ฝ่าย → แผนก | Log รวมศูนย์ + ลิงก์ตรวจสอบรายเมนู
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                activeTab === 'home'
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              หน้าหลัก (คัดกรอง & SOS)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('member')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                activeTab === 'member'
                  ? 'bg-sky-600 border-sky-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              1. สมัคร/ยืนยัน & แก้ไข
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mimi')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                activeTab === 'mimi'
                  ? 'bg-pink-600 border-pink-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              2. AI มีมี่ คุยกับผู้ใช้งาน
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('hierarchy')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                activeTab === 'hierarchy'
                  ? 'bg-violet-600 border-violet-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              3. โครงสร้างระดับโลก (โลก-แผนก)
            </button>
          </div>
        </header>

                      <AccessibilityHelper
          lastMimiText={mimiMessages[mimiMessages.length - 1]?.text || 'สวัสดีค่ะ มีมี่พร้อมดูแลคุณแล้วนะคะ'}
          onSpeakText={speakMimiText}
          onStopSpeech={stopMimiSpeech}
          onVoiceSend={(text) => {
            setActiveTab('mimi');
            sendMimiMessage(text);
          }}
        />
        <GlobalEmergencyHub
          onTriggerSos={(note, lat, lng) => {
            setStatusMsg(`🚨 แจ้งเหตุฉุกเฉิน SOS: ${note} ${lat && lng ? `(พิกัด ${lat}, ${lng})` : ''}`);
            setActiveTab('mimi');
            sendMimiMessage(`🚨 [ฉุกเฉิน SOS] ${note}`);
          }}
        />
        <OwnerSecurityVault />
        <Patient360Explorer />

        
        {statusMsg && (
          <div className="p-3 rounded-lg bg-slate-900 border border-emerald-500/40 text-sm text-emerald-200 flex flex-wrap items-center justify-between gap-2">
            <span>{statusMsg}</span>
            {highlightedRecordId && (
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                ไฮไลต์ Record: {highlightedRecordId}
              </span>
            )}
          </div>
        )}

        {inspectedLog && (
          <div className="p-4 rounded-xl bg-slate-900 border border-amber-500/40 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <div className="font-bold text-amber-300">
                รายละเอียด Log รวมศูนย์ #{inspectedLog.id} — {inspectedLog.event_name} ({inspectedLog.table_name})
              </div>
              <button
                type="button"
                onClick={() => setInspectedLog(null)}
                className="text-slate-400 hover:text-white"
              >
                ปิด
              </button>
            </div>
            <div className="text-slate-300">
              เมนูที่แก้ไข: <span className="text-sky-300">{inspectedLog.menu_label || resolveMenuKey(inspectedLog)}</span> | Record ID:{' '}
              <span className="text-emerald-300">{inspectedLog.record_id || '-'}</span>
            </div>
            {(inspectedLog.hierarchy_path || inspectedLog.payload?.hierarchy_path) && (
              <div className="text-violet-300">
                ลำดับชั้น: {inspectedLog.hierarchy_path || String(inspectedLog.payload?.hierarchy_path)}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
              <pre className="p-2 rounded bg-slate-950 border border-slate-800 overflow-x-auto text-[11px] text-slate-400">
                Before: {JSON.stringify(inspectedLog.before_data ?? inspectedLog.payload?.before_data ?? null, null, 2)}
              </pre>
              <pre className="p-2 rounded bg-slate-950 border border-slate-800 overflow-x-auto text-[11px] text-emerald-200">
                After: {JSON.stringify(inspectedLog.after_data ?? inspectedLog.payload?.after_data ?? inspectedLog.payload ?? null, null, 2)}
              </pre>
            </div>
          </div>
        )}

        {activeTab === 'hierarchy' && (
          <section className="bg-slate-900 border border-violet-900/50 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-violet-300">
                โครงสร้างระดับโลก: โลก → ทวีป → ประเทศ → จังหวัด → อำเภอ → ตำบล → หมู่บ้าน → หมู่ → ฝ่าย → แผนก
              </h2>
              <p className="text-xs text-slate-400">
                กำหนดลำดับชั้นพื้นที่และหน่วยงานเพื่อใช้ผูกกับสมาชิก ทีมดูแล และสิทธิ์การใช้งานระดับโลก
              </p>
            </div>

            <form onSubmit={handleSaveHierarchy} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">1. โลก (World)</label>
                <input
                  type="text"
                  value={worldName}
                  onChange={(e) => setWorldName(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">2. ทวีป (Continent)</label>
                <input
                  type="text"
                  value={continentName}
                  onChange={(e) => setContinentName(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">3. ประเทศ (Country)</label>
                <input
                  type="text"
                  value={countryName}
                  onChange={(e) => setCountryName(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">4. จังหวัด (Province)</label>
                <input
                  type="text"
                  value={provinceName}
                  onChange={(e) => setProvinceName(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">5. อำเภอ (District)</label>
                <input
                  type="text"
                  value={districtName}
                  onChange={(e) => setDistrictName(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">6. ตำบล (Subdistrict)</label>
                <input
                  type="text"
                  value={subdistrictName}
                  onChange={(e) => setSubdistrictName(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">7. หมู่บ้าน (Village)</label>
                <input
                  type="text"
                  value={villageName}
                  onChange={(e) => setVillageName(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">8. หมู่ที่ (Moo)</label>
                <input
                  type="text"
                  value={mooNo}
                  onChange={(e) => setMooNo(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">9. ฝ่าย (Division)</label>
                <input
                  type="text"
                  value={divisionName}
                  onChange={(e) => setDivisionName(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">10. แผนก (Department)</label>
                <input
                  type="text"
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2 md:col-span-5 flex justify-end">
                <button
                  type="submit"
                  disabled={hierarchyLoading}
                  className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 font-semibold text-sm"
                >
                  {hierarchyLoading ? 'กำลังบันทึก...' : 'บันทึกโครงสร้างลำดับชั้นระดับโลก'}
                </button>
              </div>
            </form>

            {hierarchyMsg && (
              <div className="p-3 rounded-lg bg-slate-950 border border-violet-800/60 text-xs text-violet-200">
                {hierarchyMsg}
              </div>
            )}

            <div className="space-y-2 pt-2">
              <div className="text-xs font-semibold text-slate-300">
                ตารางโครงสร้างลำดับชั้นที่บันทึกแล้ว (glife_geo_org_hierarchy — {hierarchies.length} รายการ)
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1.5 text-xs">
                {hierarchies.length === 0 ? (
                  <p className="text-slate-500">ยังไม่มีรายการโครงสร้างลำดับชั้น</p>
                ) : (
                  hierarchies.map((h) => {
                    const isMatch = highlightedRecordId === String(h.id);
                    return (
                      <div
                        key={h.id}
                        className={`p-2.5 rounded bg-slate-950 border ${
                          isMatch ? 'border-emerald-400 bg-emerald-950/30' : 'border-slate-800'
                        }`}
                      >
                        <span className="text-violet-300 font-semibold">#{h.id}</span>{' '}
                        {[
                          h.world_name,
                          h.continent_name,
                          h.country_name,
                          h.province_name,
                          h.district_name,
                          h.subdistrict_name,
                          h.village_name,
                          h.moo_no ? `หมู่ ${h.moo_no}` : null,
                          h.division_name ? `ฝ่าย ${h.division_name}` : null,
                          h.department_name ? `แผนก ${h.department_name}` : null,
                        ]
                          .filter(Boolean)
                          .join(' > ')}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'member' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-sky-400">สมัครสมาชิก & ยืนยันตัวตน (รองรับทั่วโลก)</h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSimulateInstalledAppPrefill}
                      className="px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-600 text-[11px] font-semibold text-white"
                    >
                      ดึงเบอร์ & เมล์จากเครื่องที่ติดตั้งแอป
                    </button>
                    {isVerified ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0">
                        ยืนยันตัวตนแล้ว
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-xs bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                        {isInstalledAppSession ? 'พร้อมสมัครจากเครื่อง' : 'ต้องยืนยัน OTP เมื่อใช้เบอร์อื่น'}
                      </span>
                    )}
                  </div>
                </div>

                {isInstalledAppSession && (
                  <div className="p-2.5 rounded-lg bg-teal-950/40 border border-teal-700/50 text-xs text-teal-200 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      เครื่องที่ติดตั้งแอป: เบอร์ <strong>{devicePhone || '-'}</strong> | เมล <strong>{deviceEmail || '-'}</strong>
                    </span>
                    <span className="text-[11px] text-teal-300">ดึงข้อมูลจากเครื่องอัตโนมัติแล้ว</span>
                  </div>
                )}

                <form onSubmit={handleVerifyOtp} className="space-y-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      รหัสประเทศ & เบอร์โทรศัพท์มือถือ * (รูปแบบสากล: <span className="text-emerald-300">{formattedRegPhone || '-'}</span>)
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={dialCode}
                        onChange={(e) => setDialCode(e.target.value)}
                        className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-slate-200"
                      >
                        {COUNTRY_DIAL_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        value={regPhone}
                        onChange={(e) => {
                          setRegPhone(e.target.value);
                          setAwaitingFetchOtp(false);
                        }}
                        placeholder="เช่น 0826989197 หรือ +14155550199"
                        className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={handleSendFetchOtp}
                        disabled={authLoading}
                        className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold shrink-0"
                      >
                        ส่ง OTP ดึงข้อมูล
                      </button>
                    </div>
                    {phoneMismatchWithDevice && (
                      <p className="text-[11px] text-amber-300 mt-1">
                        เบอร์ {formattedRegPhone} ไม่ตรงกับเบอร์เครื่องที่ติดตั้งแอป ({normalizedDevicePhone}) — หากรับ OTP เบอร์นี้ไม่ได้สามารถใช้อีเมลยืนยันแทนในกล่องข้างล่างได้เลยครับ
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">อีเมล</label>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="เช่น nac.ubn@gmail.com"
                        className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={handleFetchFromEmail}
                        disabled={authLoading}
                        className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold shrink-0"
                      >
                        ดึงข้อมูลจากอีเมล
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">เพศผู้สมัคร</label>
                      <select
                        value={userGender}
                        onChange={(e) => setUserGender(e.target.value === 'female' ? 'female' : 'male')}
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-slate-200"
                      >
                        <option value="male">ชาย (มีมี่เป็นหญิงอัตโนมัติ)</option>
                        <option value="female">หญิง (มีมี่เป็นหญิง)</option>
                      </select>
                    </div>
          <GlobalAiClassroom />
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">บทบาทความสัมพันธ์กับมีมี่</label>
                      <select
                        value={relationRole}
                        onChange={(e) => setRelationRole(e.target.value as RelationRole)}
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-slate-200"
                      >
                        {RELATION_OPTIONS.map((r) => (
                          <option key={r.key} value={r.key}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
          <GlobalAiClassroom />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">ชื่อที่แสดง</label>
                      <input
                        type="text"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="เช่น kong"
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">ชื่อ-นามสกุล ตามบัตร/Passport</label>
                      <input
                        type="text"
                        value={docFullName}
                        onChange={(e) => setDocFullName(e.target.value)}
                        placeholder="ชื่อตามเอกสารราชการ"
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">เลขบัตรประชาชน (13 หลัก)</label>
                      <input
                        type="text"
                        value={nationalId}
                        onChange={(e) => setNationalId(e.target.value)}
                        placeholder="เช่น 5100200089100"
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">เลขที่ Passport (สำหรับผู้ใช้ต่างชาติ/เดินทาง)</label>
                      <input
                        type="text"
                        value={passportNo}
                        onChange={(e) => setPassportNo(e.target.value)}
                        placeholder="เช่น AA1234567"
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="รหัส OTP 6 หลัก"
                      className="flex-1 min-w-[140px] rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm tracking-widest"
                    />
                    {awaitingFetchOtp && (
                      <button
                        type="button"
                        onClick={handleConfirmFetchWithOtp}
                        disabled={authLoading}
                        className="px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold shrink-0"
                      >
                        ยืนยัน OTP & ดึงข้อมูล
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleRequestOtp}
                      disabled={authLoading}
                      className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold shrink-0"
                    >
                      ขอรหัสสมัคร
                    </button>
                  </div>

                  {previewOtp && (
                    <div className="text-xs text-sky-300 bg-sky-950/40 border border-sky-800/60 rounded-lg p-2">
                      รหัส OTP 6 หลักที่ระบบส่งไป: <span className="font-bold tracking-widest">{previewOtp}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 font-semibold text-sm"
                    >
                      {authLoading ? 'กำลังดำเนินการ...' : 'ยืนยันตัวตน & สมัครสมาชิก'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGoToMimiWithContext()}
                      className="w-full py-2.5 rounded-lg bg-pink-600 hover:bg-pink-500 font-semibold text-sm"
                    >
                      ไปหน้า "มีมี่คุยกับผู้ใช้งาน" →
                    </button>
                  </div>
                </form>

                {authMsg && (
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-sky-200">
                    {authMsg}
                  </div>
                )}
              </section>

              <div className="space-y-6">
                <section className="bg-slate-900 border border-teal-800/50 rounded-xl p-5 space-y-3">
                  <h2 className="text-base font-bold text-teal-300">
                    มือถือหาย / เปลี่ยนเบอร์ใหม่ — ใช้อีเมลยืนยันแทน & ทำงานต่อ
                  </h2>
                  <p className="text-xs text-slate-400">
                    ยืนยันรหัสทางอีเมลเพื่อกู้บัญชีเดิม ผูกเบอร์ใหม่/เครื่องใหม่ และให้ AI มีมี่ดึงประวัติเดิมมาจำผู้ใช้งานคนเดิมได้ต่อเนื่อง
                  </p>
                  <form onSubmit={handleVerifyRecoveryEmail} className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="email"
                        value={recoveryEmail}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        placeholder="อีเมลที่ผูกกับบัญชีเดิม"
                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                      <input
                        type="tel"
                        value={recoveryNewPhone}
                        onChange={(e) => setRecoveryNewPhone(e.target.value)}
                        placeholder="เบอร์ใหม่ / เบอร์เครื่องปัจจุบัน"
                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        value={recoveryCode}
                        onChange={(e) => setRecoveryCode(e.target.value)}
                        placeholder="รหัสยืนยัน 6 หลักจากอีเมล"
                        className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm tracking-widest"
                      />
                      <button
                        type="button"
                        onClick={handleSendRecoveryEmailCode}
                        disabled={recoveryLoading}
                        className="px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-xs font-semibold shrink-0"
                      >
                        ส่งรหัสทางอีเมล
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="submit"
                        disabled={recoveryLoading}
                        className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-semibold text-xs"
                      >
                        {recoveryLoading ? 'กำลังกู้คืนบัญชี...' : 'ยืนยันอีเมลแทนเบอร์ใหม่ & กู้บัญชี'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGoToMimiWithContext()}
                        className="w-full py-2 rounded-lg bg-pink-600 hover:bg-pink-500 font-semibold text-xs"
                      >
                        พาไปคุยกับมีมี่ต่อทันที →
                      </button>
                    </div>
                  </form>
                  {recoveryMsg && (
                    <div className="p-2.5 rounded-lg bg-slate-950 border border-teal-800/50 text-xs text-teal-200">
                      {recoveryMsg}
                    </div>
                  )}
                  {recoveredHistory.length > 0 && (
                    <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] space-y-1">
                      <div className="font-semibold text-pink-300">
                        ประวัติเก่าที่ดึงกลับมาให้มีมี่จำได้ ({recoveredHistory.length} รายการล่าสุด):
                      </div>
                      {recoveredHistory.slice(0, 3).map((item) => (
                        <div key={item.id} className="text-slate-300 truncate">
                          • {item.symptom_input}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                  <h2 className="text-lg font-semibold text-amber-300">แก้ไขข้อมูลด้วยอีเมลหรือเบอร์มือถือ</h2>
                  <p className="text-xs text-slate-400">
                    สามารถพิมพ์ <span className="text-slate-200 font-medium">อีเมล</span> หรือ{' '}
                    <span className="text-slate-200 font-medium">เบอร์มือถือ</span> เพื่อค้นหาและแก้ไขข้อมูลส่วนตัวได้ทันที
                  </p>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={lookupInput}
                      onChange={(e) => setLookupInput(e.target.value)}
                      placeholder="กรอกอีเมล หรือ เบอร์มือถือ เพื่อค้นหา"
                      className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleLookupProfile}
                      disabled={profileLoading}
                      className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
                    >
                      ค้นหา
                    </button>
                  </div>

                  <form onSubmit={handleSaveProfile} className="space-y-3 pt-1">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">ชื่อที่แสดง</label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="แก้ไขชื่อที่แสดง"
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">เบอร์มือถือ</label>
                      <input
                        type="tel"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="แก้ไขเบอร์มือถือ"
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">อีเมล</label>
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        placeholder="แก้ไขหรือเพิ่มอีเมล"
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">เลขที่ Passport</label>
                      <input
                        type="text"
                        value={editPassport}
                        onChange={(e) => setEditPassport(e.target.value)}
                        placeholder="แก้ไขหรือเพิ่มเลขที่ Passport"
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={profileLoading}
                      className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 font-semibold text-sm"
                    >
                      {profileLoading ? 'กำลังบันทึกการแก้ไข...' : 'บันทึกการแก้ไขข้อมูล'}
                    </button>
                  </form>

                  {profileMsg && (
                    <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-amber-200">
                      {profileMsg}
                    </div>
                  )}
                </section>
              </div>
            </div>

            <section className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
              <div className="font-semibold text-sky-300">
                ตารางสมาชิกในเมนูนี้ (glife_users — {members.length} รายการ)
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1.5">
                {members.map((m) => {
                  const isMatch = highlightedRecordId === String(m.id);
                  return (
                    <div
                      key={m.id}
                      className={`p-2 rounded bg-slate-950 border flex flex-wrap justify-between gap-2 ${
                        isMatch ? 'border-emerald-400 bg-emerald-950/30' : 'border-slate-800'
                      }`}
                    >
                      <div>
                        <span className="font-semibold text-white">{m.display_name || '-'}</span> ({m.phone_or_ref}) | เมล:{' '}
                        <span className="text-sky-300">{m.email || '-'}</span> | บัตร: {m.national_id_masked || '-'} | Passport:{' '}
                        {m.passport_no || '-'}
                      </div>
                      <span className="text-slate-500">ID: {m.id.slice(0, 8)}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'mimi' && (
          <section className="bg-slate-900 border border-pink-900/50 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-lg font-bold text-pink-400">AI มีมี่ — เพื่อนคุยและผู้ช่วยดูแลสุขภาพ</h2>
                <p className="text-xs text-slate-400">
                  ผู้สมัคร: <strong>{userGender === 'male' ? 'ชาย' : 'หญิง'}</strong> | มีมี่: <strong>ผู้หญิง (เสียงโทนหญิง)</strong> | ความสัมพันธ์:{' '}
                  <strong>{RELATION_OPTIONS.find((r) => r.key === relationRole)?.label}</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={relationRole}
                  onChange={(e) => setRelationRole(e.target.value as RelationRole)}
                  className="rounded-lg bg-slate-950 border border-pink-700/60 px-2.5 py-1.5 text-xs text-pink-200"
                >
                  {RELATION_OPTIONS.map((r) => (
                    <option key={r.key} value={r.key}>
                                    บทบาท: {r.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setAutoSpeakMimi((prev) => !prev)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                    autoSpeakMimi
                      ? 'bg-pink-600/30 border-pink-500 text-pink-200'
                      : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  {autoSpeakMimi ? 'อ่านเสียงอัตโนมัติ: เปิด' : 'อ่านเสียงอัตโนมัติ: ปิด'}
                </button>
                <button
                  type="button"
                  onClick={stopMimiSpeech}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                >
                  หยุดเสียง
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pb-2">
            <span className="text-xs font-semibold text-pink-300">🧠 เลือกสมอง AI:</span>
            <select
              value={selectedAiProvider}
              onChange={(e) => setSelectedAiProvider(e.target.value)}
              aria-label="เลือกสมอง AI ที่ต้องการพูดคุย"
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-pink-500/50 text-xs font-semibold text-pink-200 focus:outline-none"
            >
              <option value="auto">อัตโนมัติ (สลับค่ายสำรองทั้ง 5 ค่าย)</option>
              <option value="glife">🧬 G-LIFE AI (สมองของแอปเรา - เรียนรู้เอง)</option>
              <option value="local">🏠 G-LIFE Sovereign AI (รันในเครื่องฟรี 100%)</option>
              <option value="gemini">✨ Google Gemini</option>
              <option value="groq">⚡ Groq (Llama 3.3 - ตอบไวมาก)</option>
              <option value="openrouter">🌐 OpenRouter (รวมโมเดลฟรี)</option>
              <option value="deepseek">🔍 DeepSeek (วิเคราะห์ละเอียด)</option>
              <option value="openai">🤖 OpenAI (GPT-4o-mini)</option>
            </select>
          </div>
          <GlobalAiClassroom />
          <div className="flex flex-wrap gap-2 text-xs">
              {[
                'มีมี่ วันนี้รู้สึกปวดหัวและตัวรุมๆ ควรดูแลยังไงดีคะ',
                'นอนไม่หลับมา 2 คืนแล้ว ขอคำแนะนำหน่อยค่ะ',
                'เล่าอาการเวียนศีรษะเวลาลุกยืนเร็วๆ ให้มีมี่ฟังค่ะ',
              ].map((quickPrompt) => (
                <button
                  key={quickPrompt}
                  type="button"
                  onClick={() => sendMimiMessage(quickPrompt)}
                  className="px-3 py-1.5 rounded-full bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300"
                >
                  {quickPrompt}
                </button>
              ))}
            </div>

            <div className="h-80 overflow-y-auto rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
              {mimiMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col max-w-[82%] rounded-2xl px-4 py-2.5 text-sm ${
                    msg.role === 'mimi'
                      ? 'self-start bg-pink-950/50 border border-pink-800/60 text-pink-100'
                      : 'self-end ml-auto bg-emerald-950/60 border border-emerald-800/60 text-emerald-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 text-[11px] opacity-75 mb-1">
                    <span className="font-semibold">
                      {msg.role === 'mimi'
                        ? `มีมี่ (ผู้หญิง • ${RELATION_OPTIONS.find((r) => r.key === relationRole)?.label})`
                        : 'คุณ'}
                    </span>
                    <div className="flex items-center gap-2">
                      {msg.role === 'mimi' && (
                        <button
                          type="button"
                          onClick={() => speakMimiText(msg.text)}
                          className="underline text-pink-300 hover:text-pink-200"
                        >
                          ฟังเสียง
                        </button>
                      )}
                      <span>{msg.time}</span>
                    </div>
                  </div>
                  <div className="whitespace-pre-line leading-relaxed">{msg.text}</div>
                </div>
              ))}
              {mimiLoading && (
                <div className="text-xs text-pink-300 animate-pulse">มีมี่กำลังพิมพ์ตอบกลับ...</div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMimiMessage();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={mimiInput}
                onChange={(e) => setMimiInput(e.target.value)}
                placeholder="พิมพ์ข้อความคุยกับมีมี่ได้เลยค่ะ..."
                className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={mimiLoading}
                className="px-5 py-2.5 rounded-lg bg-pink-600 hover:bg-pink-500 disabled:opacity-50 font-semibold text-sm"
              >
                ส่งข้อความ
              </button>
            </form>
          </section>
        )}

        {activeTab === 'home' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <h2 className="text-lg font-semibold text-white">1. คัดกรองอาการเบื้องต้น (ฟรี)</h2>
              <form onSubmit={handleScreenSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">รหัสอ้างอิง / เบอร์โทร / อีเมล (ไม่บังคับ)</label>
                  <input
                    type="text"
                    value={phoneOrRef}
                    onChange={(e) => setPhoneOrRef(e.target.value)}
                    placeholder="เช่น 08x-xxx-xxxx หรืออีเมล"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">อาการที่พบ</label>
                  <textarea
                    rows={3}
                    value={symptom}
                    onChange={(e) => setSymptom(e.target.value)}
                    placeholder="เช่น มีไข้ต่ำๆ ปวดศีรษะ เจ็บคอ มา 1 วัน..."
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loadingScreen}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-medium text-sm"
                >
                  {loadingScreen ? 'กำลังวิเคราะห์และบันทึก...' : 'คัดกรองอาการ & บันทึกประวัติ'}
                </button>
              </form>

              {aiResult && (
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs whitespace-pre-line text-slate-200">
                  {aiResult}
                </div>
              )}
            </section>

            <section className="bg-slate-900 border border-rose-900/50 rounded-xl p-5 space-y-4">
              <h2 className="text-lg font-semibold text-rose-400">2. แจ้งเหตุฉุกเฉินฉับพลัน (SOS + GPS)</h2>
              <p className="text-xs text-slate-400">
                เมื่อกดปุ่ม ระบบจะดึงพิกัด GPS ปัจจุบัน (หากอนุญาต) และบันทึกเคสฉุกเฉินพร้อม Audit Log ลงฐานข้อมูลทันที
              </p>
              <div>
                <label className="block text-xs text-slate-400 mb-1">รายละเอียดเพิ่มเติม (ถ้ามี)</label>
                <input
                  type="text"
                  value={sosNote}
                  onChange={(e) => setSosNote(e.target.value)}
                  placeholder="เช่น แน่นหน้าอก เวียนศีรษะรุนแรง"
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={handleSosTrigger}
                disabled={loadingSos}
                className="w-full py-3 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 font-bold text-sm"
              >
                {loadingSos ? 'กำลังส่งสัญญาณ SOS...' : 'กดแจ้งเหตุฉุกเฉิน SOS'}
              </button>

              <div className="pt-2 space-y-2">
                <div className="text-xs font-semibold text-slate-300">รายการ SOS ล่าสุด ({sosList.length})</div>
                <div className="max-h-36 overflow-y-auto space-y-1.5 text-xs">
                  {sosList.length === 0 ? (
                    <p className="text-slate-500">ยังไม่มีรายการแจ้งเหตุฉุกเฉิน</p>
                  ) : (
                    sosList.map((item) => {
                      const isMatch = highlightedRecordId === String(item.id);
                      return (
                        <div
                          key={item.id}
                          className={`p-2 rounded bg-slate-950 border flex justify-between ${
                            isMatch ? 'border-emerald-400 bg-emerald-950/30' : 'border-slate-800'
                          }`}
                        >
                          <span>[{item.status}] {item.note || '-'}</span>
                          <span className="text-slate-500">{new Date(item.created_at).toLocaleTimeString('th-TH')}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Log รวมศูนย์ & ลิงก์ตรวจสอบในตารางของแต่ละหน้าเมนู
              </h2>
              <p className="text-xs text-slate-400">
                รวมทุกความเคลื่อนไหวไว้ที่เดียว และกดลิงก์เพื่อเข้าไปดูรายการที่แก้ไขในตารางของแต่ละหน้าเมนูได้ทันที
              </p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="/api/logs/export"
                className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold"
              >
                ดาวน์โหลดไฟล์ Log (.jsonl)
              </a>
              <button
                type="button"
                onClick={loadLogs}
                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs"
              >
                รีเฟรชข้อมูล
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <h3 className="font-semibold text-emerald-300">ประวัติการคัดกรอง & คุยกับมีมี่ล่าสุด</h3>
              <div className="max-h-64 overflow-y-auto space-y-2">
                {screenings.length === 0 ? (
                  <p className="text-slate-500">ยังไม่มีประวัติการคัดกรอง</p>
                ) : (
                  screenings.map((s) => {
                    const isMatch = highlightedRecordId === String(s.id);
                    return (
                      <div
                        key={s.id}
                        className={`p-2.5 rounded bg-slate-950 border space-y-1 ${
                          isMatch ? 'border-emerald-400 bg-emerald-950/30' : 'border-slate-800'
                        }`}
                      >
                        <div className="font-medium text-slate-200">ข้อความ/อาการ: {s.symptom_input}</div>
                        <div className="text-slate-400 line-clamp-3">{s.ai_summary}</div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-semibold text-amber-300">Log รวมศูนย์ (คลิกลิงก์ไปดูในตารางหน้าเมนูที่แก้ไข)</h3>
              <div className="max-h-64 overflow-y-auto space-y-1.5">
                {audits.length === 0 ? (
                  <p className="text-slate-500">ยังไม่มี Audit Log</p>
                ) : (
                  audits.map((a) => (
                    <div
                      key={a.id}
                      className="p-2.5 rounded bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-amber-200 truncate">{a.event_name}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          ตาราง: {a.table_name} | {a.menu_label || String(a.payload?.menu_label || 'หน้าเมนู')} |{' '}
                          {new Date(a.recorded_at).toLocaleTimeString('th-TH')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleJumpToEditedMenuTable(a)}
                        className="px-2.5 py-1 rounded bg-sky-600/30 hover:bg-sky-600/50 border border-sky-500/50 text-sky-200 text-[11px] font-semibold shrink-0"
                      >
                        ไปดูในตารางเมนู
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
















