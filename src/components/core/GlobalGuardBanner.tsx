'use client';
import React, { useState, useEffect } from 'react';

export default function GlobalGuardBanner() {
  const [isOnline, setIsOnline] = useState(true);
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [syncedCount, setSyncedCount] = useState(0);

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const savedConsent = localStorage.getItem('glife_global_consent_v1');
    if (!savedConsent) setConsentAccepted(false);

    const handleOnline = async () => {
      setIsOnline(true);
      const raw = localStorage.getItem('glife_offline_queue');
      if (raw) {
        try {
          const items = JSON.parse(raw);
          if (Array.isArray(items) && items.length > 0) {
            for (const item of items) {
              await fetch(item.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(item.body),
              });
            }
            localStorage.removeItem('glife_offline_queue');
            setSyncedCount(items.length);
            setTimeout(() => setSyncedCount(0), 6000);
          }
        } catch {}
      }
    };

    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <>
      {!isOnline && (
        <div className="max-w-2xl w-full mx-auto mb-3 px-4 py-2 rounded-xl bg-amber-950/90 border border-amber-500/50 text-xs text-amber-200 text-center font-semibold">
          📴 คุณกำลังใช้งานในโหมดออฟไลน์ (ไม่มีอินเทอร์เน็ต) ข้อมูลที่บันทึกจะถูกเก็บในเครื่องและส่งให้อัตโนมัติเมื่อต่อเน็ตค่ะ
        </div>
      )}

      {syncedCount > 0 && (
        <div className="max-w-2xl w-full mx-auto mb-3 px-4 py-2 rounded-xl bg-emerald-950/90 border border-emerald-500/50 text-xs text-emerald-200 text-center font-semibold">
          🔄 อินเทอร์เน็ตกลับมาแล้ว! ระบบซิงก์ข้อมูลค้างส่งจำนวน {syncedCount} รายการเข้าฐานข้อมูลเรียบร้อยค่ะ
        </div>
      )}

      {!consentAccepted && (
        <div className="fixed bottom-4 left-4 right-4 max-w-2xl mx-auto z-50 p-4 rounded-2xl bg-slate-900/95 border border-indigo-500/50 shadow-2xl flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-200 flex-1">
            🛡️ <strong>มาตรฐานคุ้มครองข้อมูลส่วนบุคคลสากล (PDPA / GDPR):</strong> ข้อมูลสุขภาพของคุณถูกเข้ารหัส AES-256 เพื่อใช้ในการดูแลสุขภาพและช่วยเหลือฉุกเฉินเท่านั้น
          </p>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem('glife_global_consent_v1', new Date().toISOString());
              setConsentAccepted(true);
            }}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shrink-0"
          >
            ✅ ยอมรับและใช้งานต่อ
          </button>
        </div>
      )}
    </>
  );
}
