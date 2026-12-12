'use client';
import React, { useState } from 'react';

export interface GlifeSessionUser {
  id: string;
  displayName: string;
  contactRef: string;
  userGender: string;
  relationRole: string;
}

interface Props {
  initialUser?: GlifeSessionUser | null;
  onSuccess: (user: GlifeSessionUser) => void;
  onCancelEdit?: () => void;
}

export default function GlobalAuthOnboarding({ initialUser, onSuccess, onCancelEdit }: Props) {
  const [displayName, setDisplayName] = useState(initialUser?.displayName || '');
  const [contactRef, setContactRef] = useState(initialUser?.contactRef || '');
  const [userGender, setUserGender] = useState(initialUser?.userGender || 'male');
  const [relationRole, setRelationRole] = useState(initialUser?.relationRole || 'friend');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const collectDeviceBiometric = async () => {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    const scr = typeof window !== 'undefined' ? window.screen : null;
    let hardwareReady = false;
    try {
      if (typeof window !== 'undefined' && window.PublicKeyCredential) {
        hardwareReady = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      }
    } catch {}

    const rawSig = `${nav?.platform || ''}|${nav?.language || ''}|${scr?.width || 0}x${scr?.height || 0}|${Intl.DateTimeFormat().resolvedOptions().timeZone || ''}`;
    const fingerprint = typeof btoa !== 'undefined' ? btoa(unescape(encodeURIComponent(rawSig))).slice(0, 48) : rawSig;

    return {
      fingerprint,
      platform: nav?.platform || 'Mobile/Web',
      userAgent: nav?.userAgent || '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Bangkok',
      screen: scr ? `${scr.width}x${scr.height}` : '',
      hardwareReady,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || !contactRef.trim()) return;
    setLoading(true);
    setErrorMsg('');

    try {
      const biometric = await collectDeviceBiometric();
      const res = await fetch('/api/auth/quick-connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName,
          contactRef,
          userGender,
          relationRole,
          biometric,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.user) {
        localStorage.setItem('glife_active_user', JSON.stringify(data.user));
        onSuccess(data.user);
      } else {
        setErrorMsg(data.error || 'ไม่สามารถบันทึกข้อมูลได้');
      }
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto rounded-3xl bg-slate-900/95 border border-pink-500/30 p-6 sm:p-8 shadow-2xl space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-pink-500 to-indigo-500 text-2xl shadow-lg">
          💖
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-white">
          {initialUser ? 'แก้ไขข้อมูลส่วนตัว' : 'ยินดีต้อนรับสู่ G-LIFE'}
        </h1>
        <p className="text-xs text-slate-300">
          {initialUser
            ? 'อัปเดตชื่อหรือบทบาทความสัมพันธ์กับ AI คู่ใจของคุณ'
            : 'สมัครง่ายใน 10 วินาที • ระบบบันทึกอัตลักษณ์เครื่องแบบล็อกปลอดภัยอัตโนมัติ'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">ชื่อเล่นของคุณ (ให้ AI เรียกชื่อ)</label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="เช่น พี่ก้อง, น้องแนน..."
            className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:border-pink-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">เบอร์โทรศัพท์มือถือ หรือ อีเมล</label>
          <input
            type="text"
            required
            value={contactRef}
            onChange={(e) => setContactRef(e.target.value)}
            placeholder="เช่น 0826989197 หรือ nac.ubn@gmail.com"
            className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:border-pink-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">เพศของคุณ</label>
            <select
              value={userGender}
              onChange={(e) => setUserGender(e.target.value)}
              className="w-full px-3 py-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="male">👨 ผู้ชาย</option>
              <option value="female">👩 ผู้หญิง</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">ให้ AI เป็นใครสำหรับคุณ</label>
            <select
              value={relationRole}
              onChange={(e) => setRelationRole(e.target.value)}
              className="w-full px-3 py-3 rounded-xl bg-slate-950 border border-pink-500/40 text-xs text-pink-200 font-semibold"
            >
              <option value="friend">🤝 เพื่อนซี้คู่ใจ</option>
              <option value="sibling">👧 พี่น้องที่ห่วงใย</option>
              <option value="lover">💕 คนรักที่แสนดี</option>
              <option value="parent">🏡 พ่อแม่ / ครอบครัว</option>
            </select>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-950/80 border border-emerald-500/20 text-[11px] text-emerald-300 flex items-center gap-2">
          <span>🔒</span>
          <span>ระบบเก็บข้อมูลอัตลักษณ์เครื่องแยกตารางและล็อกรหัสลับไว้ให้ปลอดภัย 100%</span>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="flex gap-2 pt-1">
          {onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300"
            >
              ยกเลิก
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white text-sm font-bold shadow-lg disabled:opacity-50"
          >
            {loading ? 'กำลังบันทึกข้อมูล...' : initialUser ? '💾 บันทึกการแก้ไข' : '🚀 เริ่มต้นใช้งาน & คุยกับมีมี่ทันที'}
          </button>
        </div>
      </form>
    </div>
  );
}
