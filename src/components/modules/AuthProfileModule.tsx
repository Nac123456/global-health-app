'use client';
import React, { useState } from 'react';
import GlifeModuleTemplate from '@/components/core/GlifeModuleTemplate';

export interface GlifeSessionUser {
  id: string;
  displayName: string;
  contactRef: string;
  email?: string;
  userGender: string;
  relationRole: string;
  staffCode?: string;
}

interface Props {
  initialUser?: GlifeSessionUser | null;
  onSuccess: (user: GlifeSessionUser) => void;
  onCancelEdit?: () => void;
}

export default function AuthProfileModule({ initialUser, onSuccess, onCancelEdit }: Props) {
  const [tab, setTab] = useState<'login' | 'register' | 'recover'>(initialUser ? 'register' : 'login');
  const [dialCode, setDialCode] = useState('+66');
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');

  const [displayName, setDisplayName] = useState(initialUser?.displayName || '');
  const [fullNameLocal, setFullNameLocal] = useState('');
  const [passportNo, setPassportNo] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O');
  const [phone, setPhone] = useState(initialUser?.contactRef || '');
  const [email, setEmail] = useState(initialUser?.email || '');
  const [password, setPassword] = useState('');
  const [userGender, setUserGender] = useState(initialUser?.userGender || 'male');
  const [relationRole, setRelationRole] = useState(initialUser?.relationRole || 'friend');

  const [otpInput, setOtpInput] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [demoOtp, setDemoOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const formatPhone = (raw: string) => {
    const t = raw.trim();
    if (!t || t.includes('@') || t.startsWith('+')) return t;
    return `${dialCode}${t.replace(/^0+/, '')}`;
  };

  const handleSendOtp = async (target: string) => {
    const clean = formatPhone(target);
    if (!clean) { setMsg('กรุณากรอกเบอร์มือถือหรืออีเมลก่อนค่ะ'); return; }
    setMsg('');
    try {
      const res = await fetch('/api/modules/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', targetContact: clean }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setMsg(data.message);
        if (data.demoOtp) setDemoOtp(data.demoOtp);
      } else setMsg(data.error || 'ส่ง OTP ไม่สำเร็จ');
    } catch { setMsg('ไม่สามารถส่ง OTP ได้ในขณะนี้'); }
  };

  const handleVerifyOtp = async (target: string, code: string) => {
    const clean = formatPhone(target);
    if (!clean || !code.trim()) return false;
    try {
      const res = await fetch('/api/modules/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', targetContact: clean, otpCode: code.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.verified) {
        setOtpVerified(true);
        setDemoOtp('');
        setMsg('✅ ยืนยันรหัส OTP สำเร็จค่ะ');
        return true;
      }
      setMsg(data.error || 'รหัส OTP ไม่ถูกต้อง');
      return false;
    } catch { return false; }
  };
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = formatPhone(loginId);
    if (!id) return;
    setLoading(true); setMsg('');
    try {
      const res = await fetch('/api/modules/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'login', loginId: id, password: loginPass, viaOtp: otpVerified }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.user) {
        localStorage.setItem('glife_active_user', JSON.stringify(data.user));
        onSuccess(data.user);
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
      } else setMsg(data.error || 'เข้าสู่ระบบไม่สำเร็จ');
    } catch { setMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'); }
    finally { setLoading(false); }
  };

  const handleRegisterOrEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = formatPhone(phone);
    const target = cleanPhone || email.trim();
    if (!displayName.trim() || !target) { setMsg('กรุณากรอกชื่อและเบอร์มือถือหรืออีเมลค่ะ'); return; }
    if (!otpVerified && otpInput.trim()) {
      const ok = await handleVerifyOtp(target, otpInput);
      if (!ok) return;
    } else if (!otpVerified) { setMsg('กรุณากดขอรหัส OTP และยืนยันก่อนบันทึกค่ะ'); return; }

    setLoading(true); setMsg('');
    try {
      const res = await fetch('/api/modules/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: initialUser ? 'edit' : 'register',
          userId: initialUser?.id || '',
          displayName, fullNameLocal, passportNo, birthDate, bloodGroup,
          phone: cleanPhone, email, password, userGender, relationRole,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.user) {
        localStorage.setItem('glife_active_user', JSON.stringify(data.user));
        onSuccess(data.user);
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
      } else setMsg(data.error || 'บันทึกข้อมูลไม่สำเร็จ');
    } catch { setMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'); }
    finally { setLoading(false); }
  };
  return (
    <GlifeModuleTemplate icon="🪪" title={initialUser ? 'แก้ไขข้อมูลโปรไฟล์' : 'บัญชีสุขภาพสากล G-LIFE'} subtitle="มาตรฐานความปลอดภัยระดับโลก • รองรับทุกประเทศ">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { setTab('login'); setMsg(''); }} className={`py-2.5 rounded-xl text-xs font-bold ${tab === 'login' ? 'bg-emerald-600 text-white' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}>🔑 เข้าสู่ระบบ (เคยสมัครแล้ว)</button>
          <button type="button" onClick={() => { setTab('register'); setMsg(''); }} className={`py-2.5 rounded-xl text-xs font-bold ${tab === 'register' ? 'bg-pink-600 text-white' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}>📝 {initialUser ? 'แก้ไขโปรไฟล์' : 'สมัครสมาชิกใหม่'}</button>
        </div>

        {tab === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-3">
            <div className="flex gap-1.5">
              <select value={dialCode} onChange={(e) => setDialCode(e.target.value)} className="px-2.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                <option value="+66">🇹🇭 +66</option><option value="+856">🇱🇦 +856</option><option value="+81">🇯🇵 +81</option><option value="+86">🇨🇳 +86</option><option value="+1">🇺🇸 +1</option><option value="+44">🇬🇧 +44</option>
              </select>
              <input type="text" required value={loginId} onChange={(e) => setLoginId(e.target.value)} placeholder="เบอร์มือถือ หรือ อีเมล..." className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
            <input type="password" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} placeholder="รหัสผ่าน" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            {msg && <div className="p-2.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-200">{msg}</div>}
            <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow">{loading ? 'กำลังตรวจสอบ...' : '🚀 เข้าสู่ระบบ & คุยกับมีมี่'}</button>
          </form>
        ) : (
          <form onSubmit={handleRegisterOrEdit} className="space-y-3">
            <input type="text" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="ชื่อที่อยากให้มีมี่เรียก *" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input type="text" value={fullNameLocal} onChange={(e) => setFullNameLocal(e.target.value)} placeholder="ชื่อ-นามสกุล (บัตรประชาชน)" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
              <input type="text" value={passportNo} onChange={(e) => setPassportNo(e.target.value)} placeholder="เลขบัตร ปชช. หรือ Passport" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                <option value="O">กรุ๊ปเลือด O</option><option value="A">กรุ๊ปเลือด A</option><option value="B">กรุ๊ปเลือด B</option><option value="AB">กรุ๊ปเลือด AB</option>
              </select>
            </div>
            <div className="flex gap-1.5">
              <select value={dialCode} onChange={(e) => setDialCode(e.target.value)} className="px-2.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                <option value="+66">🇹🇭 +66</option><option value="+856">🇱🇦 +856</option><option value="+81">🇯🇵 +81</option><option value="+86">🇨🇳 +86</option><option value="+1">🇺🇸 +1</option><option value="+44">🇬🇧 +44</option>
              </select>
              <input type="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setOtpVerified(false); }} placeholder="เบอร์โทรศัพท์มือถือ *" className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="อีเมล (สำหรับกู้คืนบัญชี)" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="ตั้งรหัสผ่าน" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select value={userGender} onChange={(e) => setUserGender(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                <option value="male">👨 ผู้ชาย</option><option value="female">👩 ผู้หญิง</option>
              </select>
              <select value={relationRole} onChange={(e) => setRelationRole(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-pink-500/40 text-xs text-pink-200">
                <option value="friend">🤝 เพื่อนซี้คู่ใจ</option><option value="sibling">👧 น้องสาวที่ห่วงใย</option><option value="lover">💕 คนรักที่แสนดี</option><option value="parent">🏡 ครอบครัว</option>
              </select>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950 border border-amber-500/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-300">🔐 ยืนยันรหัส OTP</span>
                <button type="button" onClick={() => handleSendOtp(phone || email)} className="px-3 py-1 rounded-lg bg-amber-600 text-slate-950 text-xs font-bold">📩 ขอรหัส OTP</button>
              </div>
              {demoOtp && <div className="text-xs text-emerald-300">รหัส OTP ของคุณ: <strong>{demoOtp}</strong></div>}
              <div className="flex gap-2">
                <input type="text" maxLength={6} value={otpInput} onChange={(e) => setOtpInput(e.target.value)} placeholder="รหัส 6 หลัก" className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white tracking-widest" />
                <button type="button" onClick={() => handleVerifyOtp(phone || email, otpInput)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">{otpVerified ? '✅ ผ่านแล้ว' : 'ยืนยัน'}</button>
              </div>
            </div>
            {msg && <div className="p-2.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-200">{msg}</div>}
            <div className="flex gap-2">
              {onCancelEdit && <button type="button" onClick={onCancelEdit} className="px-4 py-3 rounded-xl bg-slate-800 text-xs font-bold text-slate-300">ยกเลิก</button>}
              <button type="submit" disabled={loading} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 text-white text-sm font-bold shadow">{loading ? 'กำลังบันทึก...' : '🚀 ยืนยัน & เข้าหน้ามีมี่'}</button>
            </div>
          </form>
        )}
      </div>
    </GlifeModuleTemplate>
  );
}