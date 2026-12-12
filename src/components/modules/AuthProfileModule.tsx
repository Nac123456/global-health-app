'use client';
import React, { useState, useEffect } from 'react';
import { DIAL_CODES, type GlifeSessionUser } from './auth/authTypes';
import AuthRecoverTab from './auth/AuthRecoverTab';

export type { GlifeSessionUser } from './auth/authTypes';

interface Props {
  initialUser?: GlifeSessionUser | null;
  onSuccess: (user: GlifeSessionUser) => void;
  onCancelEdit?: () => void;
}

export default function AuthProfileModule({ initialUser, onSuccess, onCancelEdit }: Props) {
  const [tab, setTab] = useState<'login' | 'form' | 'recover'>(initialUser ? 'form' : 'login');
  const [password, setPassword] = useState('');
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const [displayName, setDisplayName] = useState(initialUser?.displayName || '');
  const [fullNameLocal, setFullNameLocal] = useState('');
  const [fullNameEn, setFullNameEn] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [passportNo, setPassportNo] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O');
  const [nationality, setNationality] = useState('TH');
  const [countryCode, setCountryCode] = useState('TH');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [dialCode, setDialCode] = useState('+66');
  const [phone, setPhone] = useState(initialUser?.contactRef || '');
  const [email, setEmail] = useState(initialUser?.email || '');
  const [userGender, setUserGender] = useState(initialUser?.userGender || 'male');
  const [relationRole, setRelationRole] = useState(initialUser?.relationRole || 'friend');

  const [otpInput, setOtpInput] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');

  useEffect(() => {
    if (!initialUser?.contactRef) return;
    fetch('/api/modules/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'lookup', query: initialUser.contactRef }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.ok && data.profile) {
          const p = data.profile;
          setDisplayName(p.displayName || initialUser.displayName);
          setFullNameLocal(p.fullNameLocal || '');
          setFullNameEn(p.fullNameEn || '');
          setNationalId(p.nationalId || '');
          setPassportNo(p.passportNo || '');
          setBirthDate(p.birthDate || '');
          setBloodGroup(p.bloodGroup || 'O');
          setNationality(p.nationality || 'TH');
          setCountryCode(p.countryCode || 'TH');
          setAddress(p.address || '');
          setEmergencyContact(p.emergencyContact || '');
          setPhone(p.phone || '');
          setEmail(p.email || '');
        }
      })
      .catch(() => {});
  }, [initialUser]);

  const handlePullFromPhone = async () => {
    setErrorMsg('');
    try {
      const navAny = navigator as unknown as {
        contacts?: {
          select: (
            props: string[],
            opts?: { multiple?: boolean }
          ) => Promise<Array<{ name?: string[]; tel?: string[]; email?: string[] }>>;
        };
      };
      if (navAny.contacts && typeof navAny.contacts.select === 'function') {
        const contacts = await navAny.contacts.select(['name', 'tel', 'email'], { multiple: false });
        if (contacts?.[0]) {
          const c = contacts[0];
          if (c.name?.[0]) {
            setFullNameLocal(c.name[0]);
            if (!displayName) setDisplayName(c.name[0].split(' ')[0]);
          }
          if (c.tel?.[0]) setPhone(c.tel[0].replace(/\s+/g, ''));
          if (c.email?.[0]) setEmail(c.email[0]);
          setInfoMsg('ดึงข้อมูลจากเครื่องเรียบร้อยแล้วค่ะ');
          return;
        }
      }
      setInfoMsg('แตะที่ช่องกรอกข้อมูลเพื่อใช้ระบบเติมข้อความอัตโนมัติของมือถือได้เลยค่ะ');
    } catch {
      setInfoMsg('แตะที่ช่องกรอกข้อมูลเพื่อใช้ระบบเติมข้อความอัตโนมัติของมือถือได้เลยค่ะ');
    }
  };

  const handleSendOtp = async (target: string, purpose: string) => {
    if (!target.trim()) {
      setErrorMsg('กรุณากรอกเบอร์มือถือหรืออีเมลก่อนขอรับรหัส OTP ค่ะ');
      return;
    }
    setErrorMsg('');
    try {
      const res = await fetch('/api/modules/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', targetContact: target.trim(), purpose }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setInfoMsg(data.message);
        if (data.demoOtp) setDemoOtpHint(data.demoOtp);
      } else {
        setErrorMsg(data.error || 'ส่ง OTP ไม่สำเร็จ');
      }
    } catch {
      setErrorMsg('ไม่สามารถส่ง OTP ได้ในขณะนี้');
    }
  };

  const handleVerifyOtp = async (target: string, code: string) => {
    if (!code.trim()) return false;
    try {
      const res = await fetch('/api/modules/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', targetContact: target.trim(), otpCode: code.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.verified) {
        setOtpVerified(true);
        setDemoOtpHint('');
        setInfoMsg('ยืนยันรหัส OTP สำเร็จแล้วค่ะ');
        return true;
      }
      setErrorMsg(data.error || 'รหัส OTP ไม่ถูกต้อง');
      return false;
    } catch {
      return false;
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginId.trim()) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const normalizedId = loginId.includes('@')
        ? loginId.trim()
        : loginId.startsWith('+')
        ? loginId.trim()
        : `${dialCode}${loginId.trim().replace(/^0+/, '')}`;
      const res = await fetch('/api/modules/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'login', loginId: normalizedId, password: loginPass, viaOtp: otpVerified }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.user) {
        localStorage.setItem('glife_active_user', JSON.stringify(data.user));
        onSuccess(data.user);
      } else {
        setErrorMsg(data.error || 'เข้าสู่ระบบไม่สำเร็จ');
      }
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const formattedPhone = phone.trim() ? `${dialCode}${phone.trim().replace(/^0+/, '')}` : '';
    const targetContact = formattedPhone || email.trim();
    if (!displayName.trim() || !targetContact) {
      setErrorMsg('กรุณากรอกชื่อและเบอร์มือถือหรืออีเมลค่ะ');
      return;
    }
    if (!otpVerified && otpInput.trim()) {
      const ok = await handleVerifyOtp(targetContact, otpInput);
      if (!ok) return;
    } else if (!otpVerified) {
      setErrorMsg('กรุณากดขอรับรหัส OTP และยืนยันตัวตนก่อนบันทึกข้อมูลค่ะ');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const nav = typeof navigator !== 'undefined' ? navigator : null;
      const scr = typeof window !== 'undefined' ? window.screen : null;
      const rawSig = `${nav?.platform || ''}|${nav?.language || ''}|${scr?.width || 0}x${scr?.height || 0}`;
      const fingerprint =
        typeof btoa !== 'undefined' ? btoa(unescape(encodeURIComponent(rawSig))).slice(0, 48) : rawSig;

      const res = await fetch('/api/modules/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: initialUser ? 'edit' : 'register',
          userId: initialUser?.id || '',
          password,
          displayName,
          fullNameLocal,
          fullNameEn,
          nationalId,
          passportNo,
          birthDate,
          bloodGroup,
          nationality,
          countryCode,
          address,
          emergencyContact,
          phone: formattedPhone,
          email,
          userGender,
          relationRole,
          staffCode: 'STAFF-001',
          biometric: { fingerprint, platform: nav?.platform || 'Mobile/Web' },
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.user) {
        localStorage.setItem('glife_active_user', JSON.stringify(data.user));
        onSuccess(data.user);
      } else {
        setErrorMsg(data.error || 'บันทึกข้อมูลไม่สำเร็จ');
      }
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto rounded-3xl bg-slate-900/95 border border-pink-500/30 p-6 sm:p-8 shadow-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            {initialUser ? 'แก้ไขข้อมูลสุขภาพและโปรไฟล์สากล' : 'ลงทะเบียนสุขภาพสากล G-LIFE'}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            มาตรฐานข้อมูลสำหรับโรงพยาบาลและหน่วยกู้ชีพทั่วโลก • เข้ารหัสความปลอดภัย AES-256
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => { setTab('login'); setErrorMsg(''); }} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${tab === 'login' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'}`}>
            เข้าสู่ระบบ
          </button>
          <button type="button" onClick={() => { setTab('form'); setErrorMsg(''); }} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${tab === 'form' ? 'bg-pink-600 text-white' : 'bg-slate-800 text-slate-300'}`}>
            {initialUser ? 'แก้ไขโปรไฟล์' : 'สมัครสมาชิกใหม่'}
          </button>
          <button type="button" onClick={() => { setTab('recover'); setErrorMsg(''); }} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${tab === 'recover' ? 'bg-amber-600 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
            กู้คืน / เปลี่ยนเบอร์
          </button>
        </div>
      </div>

      {infoMsg && <div className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-300">{infoMsg}</div>}
      {errorMsg && <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-300">{errorMsg}</div>}

      {tab === 'login' ? (
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">เบอร์โทรศัพท์มือถือ หรือ อีเมล</label>
            <div className="flex gap-1.5">
              <select value={dialCode} onChange={(e) => setDialCode(e.target.value)} className="px-2.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                {DIAL_CODES.map((d) => <option key={d.code} value={d.code}>{d.label}</option>)}
              </select>
              <input type="text" required value={loginId} onChange={(e) => setLoginId(e.target.value)} placeholder="เบอร์มือถือ หรือ อีเมล" className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">รหัสผ่าน</label>
            <input type="password" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} placeholder="รหัสผ่านของคุณ" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>
          <button type="submit" disabled={loading} className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow-lg">
            {loading ? 'กำลังตรวจสอบบัญชี...' : 'เข้าสู่ระบบและคุยกับมีมี่'}
          </button>
        </form>
      ) : tab === 'form' ? (
        <form onSubmit={handleSubmitProfile} className="space-y-4">
          <button type="button" onClick={handlePullFromPhone} className="w-full py-2.5 rounded-xl bg-sky-950/70 hover:bg-sky-900 border border-sky-500/40 text-xs font-bold text-sky-200">
            ดึงชื่อ-เบอร์-อีเมลจากมือถืออัตโนมัติ
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">ชื่อเล่น *</label>
              <input type="text" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="เช่น ก้อง" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">ชื่อ-นามสกุล (ท้องถิ่น)</label>
              <input type="text" autoComplete="name" value={fullNameLocal} onChange={(e) => setFullNameLocal(e.target.value)} placeholder="ชื่อ-นามสกุล" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Full Name (Passport)</label>
              <input type="text" value={fullNameEn} onChange={(e) => setFullNameEn(e.target.value)} placeholder="FIRSTNAME LASTNAME" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">เลขประจำตัวประชาชน</label>
              <input type="text" value={nationalId} onChange={(e) => setNationalId(e.target.value)} placeholder="13 หลัก" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">เลขหนังสือเดินทาง (Passport No.)</label>
              <input type="text" value={passportNo} onChange={(e) => setPassportNo(e.target.value)} placeholder="เช่น AA1234567" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">วันเดือนปีเกิด</label>
              <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">กรุ๊ปเลือด</label>
              <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                <option value="O">กรุ๊ป O</option>
                <option value="A">กรุ๊ป A</option>
                <option value="B">กรุ๊ป B</option>
                <option value="AB">กรุ๊ป AB</option>
                <option value="UNKNOWN">ไม่ทราบ</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">สัญชาติ</label>
              <input type="text" value={nationality} onChange={(e) => setNationality(e.target.value)} placeholder="TH" className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">ประเทศ</label>
              <input type="text" value={countryCode} onChange={(e) => setCountryCode(e.target.value)} placeholder="TH" className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">ที่อยู่ปัจจุบัน</label>
              <input type="text" autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="ที่อยู่สำหรับกู้ชีพ/รพ." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">ผู้ติดต่อฉุกเฉิน</label>
              <input type="text" value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} placeholder="ชื่อญาติ + เบอร์โทร" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">เบอร์โทรศัพท์มือถือ *</label>
              <div className="flex gap-1.5">
                <select value={dialCode} onChange={(e) => setDialCode(e.target.value)} aria-label="รหัสประเทศ" className="px-2.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                  {DIAL_CODES.map((d) => <option key={d.code} value={d.code}>{d.label}</option>)}
                </select>
                <input type="tel" autoComplete="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setOtpVerified(false); }} placeholder="เช่น 812345678" className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">อีเมล *</label>
              <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">เพศของคุณ</label>
              <select value={userGender} onChange={(e) => setUserGender(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                <option value="male">ผู้ชาย</option>
                <option value="female">ผู้หญิง</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">ให้ AI เป็นใครสำหรับคุณ</label>
              <select value={relationRole} onChange={(e) => setRelationRole(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-pink-500/40 text-xs text-pink-200 font-semibold">
                <option value="friend">เพื่อนซี้คู่ใจ</option>
                <option value="sibling">พี่น้องที่ห่วงใย</option>
                <option value="lover">คนรักที่แสนดี</option>
                <option value="parent">พ่อแม่ / ครอบครัว</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-300 mb-1">รหัสผ่านเข้าสู่ระบบ</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="อย่างน้อย 6 ตัวอักษร" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950 border border-amber-500/30 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-300">ยืนยันตัวตนด้วยรหัส OTP</span>
              <button
                type="button"
                onClick={() => handleSendOtp(phone.trim() ? `${dialCode}${phone.trim().replace(/^0+/, '')}` : email, initialUser ? 'EDIT_PROFILE' : 'REGISTER')}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 text-xs font-bold"
              >
                ขอรหัส OTP
              </button>
            </div>
            {demoOtpHint && <div className="text-xs text-emerald-300 bg-emerald-950/60 px-3 py-1.5 rounded-lg">OTP: <strong>{demoOtpHint}</strong></div>}
            <div className="flex gap-2">
              <input type="text" maxLength={6} value={otpInput} onChange={(e) => setOtpInput(e.target.value)} placeholder="รหัส OTP 6 หลัก" className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white tracking-widest" />
              <button
                type="button"
                onClick={() => handleVerifyOtp(phone.trim() ? `${dialCode}${phone.trim().replace(/^0+/, '')}` : email, otpInput)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                {otpVerified ? 'ยืนยันแล้ว' : 'ยืนยัน OTP'}
              </button>
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            {onCancelEdit && (
              <button type="button" onClick={onCancelEdit} className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300">
                ยกเลิก
              </button>
            )}
            <button type="submit" disabled={loading} className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white text-sm font-bold shadow-lg disabled:opacity-50">
              {loading ? 'กำลังบันทึก...' : initialUser ? 'บันทึกการแก้ไขโปรไฟล์' : 'ยืนยันลงทะเบียนและเข้าคุยกับมีมี่'}
            </button>
          </div>
        </form>
      ) : (
        <AuthRecoverTab
          dialCode={dialCode}
          onDialCodeChange={setDialCode}
          onSendOtp={handleSendOtp}
          onVerifyOtp={handleVerifyOtp}
          demoOtpHint={demoOtpHint}
          onError={setErrorMsg}
          onSuccess={onSuccess}
        />
      )}
    </div>
  );
}
