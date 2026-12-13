'use client';
import React, { useEffect, useState } from 'react';

export type HomePrivacyTab = 'PRIVACY' | 'ANNOUNCEMENT' | 'HELP' | 'ABOUT';

interface Props {
  userName: string;
  onLogAction: (detail: string) => void;
  initialTab?: HomePrivacyTab;
}

export default function FrontHomePrivacyHelpMenuModule({
  userName,
  onLogAction,
  initialTab = 'ANNOUNCEMENT',
}: Props) {
  const [homeLayout, setHomeLayout] = useState<'CARE_FIRST' | 'CLASSIC_CARDS'>('CARE_FIRST');
  const [language, setLanguage] = useState<'th' | 'en' | 'ja'>(() => {
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('glife_front_lang_v1');
        if (saved === 'th' || saved === 'en' || saved === 'ja') return saved;
      }
    } catch {}
    return 'th';
  });
  const [privacyLock, setPrivacyLock] = useState<boolean>(true);
  const [activeInfoBox, setActiveInfoBox] = useState<HomePrivacyTab>(initialTab);

  useEffect(() => {
    setActiveInfoBox(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => {
            const next = homeLayout === 'CARE_FIRST' ? 'CLASSIC_CARDS' : 'CARE_FIRST';
            setHomeLayout(next);
            onLogAction(`ตั้งค่าหน้าหลัก: ${next}`);
          }}
          className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-1"
        >
          <div className="text-xs font-extrabold text-slate-900">หน้าหลัก</div>
          <div className="text-xs font-bold text-[#06C755]">
            {homeLayout === 'CARE_FIRST' ? 'เน้นดูแล & มีมี่ก่อน' : 'การ์ดเมนูคลาสสิก'}
          </div>
        </button>

        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
          <label htmlFor="front-lang-select" className="text-xs font-extrabold text-slate-900 block">
            ภาษา (Language)
          </label>
          <select
            id="front-lang-select"
            value={language}
            onChange={(e) => {
              const nextLang = e.target.value as typeof language;
              setLanguage(nextLang);
              onLogAction(`เปลี่ยนภาษาเป็น: ${nextLang}`);
            }}
            className="w-full h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
          >
            <option value="th">ไทย (Thai)</option>
            <option value="en">English</option>
            <option value="ja">日本語 (Japanese)</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = !privacyLock;
            setPrivacyLock(next);
            onLogAction(`ศูนย์ความเป็นส่วนตัว: ${next ? 'เปิดคุ้มครองเข้ม' : 'มาตรฐาน'}`);
          }}
          className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-1"
        >
          <div className="text-xs font-extrabold text-slate-900">ศูนย์ความเป็นส่วนตัว</div>
          <div className="text-xs font-bold text-slate-700">
            {privacyLock ? 'คุ้มครองข้อมูลเข้มข้น' : 'มาตรฐานทั่วไป'}
          </div>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setActiveInfoBox('ANNOUNCEMENT')}
          className={`px-3.5 py-2 rounded-full text-xs font-bold ${
            activeInfoBox === 'ANNOUNCEMENT'
              ? 'bg-[#06C755] text-white'
              : 'bg-slate-100 text-slate-800'
          }`}
        >
          ประกาศ
        </button>
        <button
          type="button"
          onClick={() => setActiveInfoBox('PRIVACY')}
          className={`px-3.5 py-2 rounded-full text-xs font-bold ${
            activeInfoBox === 'PRIVACY'
              ? 'bg-[#06C755] text-white'
              : 'bg-slate-100 text-slate-800'
          }`}
        >
          นโยบายความเป็นส่วนตัว
        </button>
        <button
          type="button"
          onClick={() => setActiveInfoBox('HELP')}
          className={`px-3.5 py-2 rounded-full text-xs font-bold ${
            activeInfoBox === 'HELP'
              ? 'bg-[#06C755] text-white'
              : 'bg-slate-100 text-slate-800'
          }`}
        >
          ศูนย์ช่วยเหลือ
        </button>
        <button
          type="button"
          onClick={() => setActiveInfoBox('ABOUT')}
          className={`px-3.5 py-2 rounded-full text-xs font-bold ${
            activeInfoBox === 'ABOUT'
              ? 'bg-[#06C755] text-white'
              : 'bg-slate-100 text-slate-800'
          }`}
        >
          เกี่ยวกับ G-LIFE
        </button>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-800 leading-relaxed space-y-1">
        {activeInfoBox === 'ANNOUNCEMENT' && (
          <>
            <div className="font-extrabold text-slate-900">ประกาศระบบ G-LIFE</div>
            <div>
              ยินดีต้อนรับ {userName} สู่ระบบดูแลสุขภาพและเพื่อนคู่คิดอัจฉริยะ รองรับผู้สูงอายุ เด็ก และกลุ่มเปราะบาง พร้อมบันทึก Log ทุกการใช้งานค่ะ
            </div>
          </>
        )}
        {activeInfoBox === 'PRIVACY' && (
          <>
            <div className="font-extrabold text-slate-900">นโยบายความเป็นส่วนตัว</div>
            <div>
              ข้อมูลการสนทนา บัญชี และรหัสยืนยันถูกเข้ารหัสก่อนจัดเก็บ และมีประวัติตรวจสอบย้อนหลังได้ทุกครั้งค่ะ
            </div>
          </>
        )}
        {activeInfoBox === 'HELP' && (
          <>
            <div className="font-extrabold text-slate-900">ศูนย์ช่วยเหลือ</div>
            <div>
              หากต้องการความช่วยเหลือเร่งด่วน สามารถเปิดโหมดกลุ่มเปราะบาง ใช้ปุ่มภาษามือ/ลำโพง หรือติดต่อผู้ดูแลประจำบ้านได้ทันทีค่ะ
            </div>
          </>
        )}
        {activeInfoBox === 'ABOUT' && (
          <>
            <div className="font-extrabold text-slate-900">เกี่ยวกับ G-LIFE</div>
            <div>
              แพลตฟอร์ม G-LIFE ออกแบบแบบแยกโมดูลชัดเจน ใช้งานง่ายบนแอป และรองรับการเชื่อมต่อฐานข้อมูลกลางและบันทึก Log อย่างต่อเนื่องค่ะ
            </div>
          </>
        )}
      </div>
    </div>
  );
}

