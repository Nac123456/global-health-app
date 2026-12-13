'use client';
import React, { useState } from 'react';
import { glifeEncryptForDb } from '../../core/GlifeGraphicTemplate';

interface Props {
  userName: string;
  onLogAction: (detail: string) => void;
}

export default function FrontFriendsMenuModule({ userName, onLogAction }: Props) {
  const [autoAdd, setAutoAdd] = useState<boolean>(false);
  const [allowAddByPhone, setAllowAddByPhone] = useState<boolean>(true);
  const [hiddenAccounts, setHiddenAccounts] = useState<string[]>(['ญาสินี (โหมดซ่อนชั่วคราว)']);
  const [blockedAccounts, setBlockedAccounts] = useState<string[]>([]);
  const [targetInput, setTargetInput] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('พร้อมจัดการรายชื่อเพื่อนและผู้ดูแลค่ะ');

  const toggleSetting = (label: string, nextVal: boolean, setter: (v: boolean) => void) => {
    setter(nextVal);
    const enc = glifeEncryptForDb(JSON.stringify({ label, nextVal, userName }), {
      channel: 'GLIFE-FRONT-FRIENDS',
      guardToken: 'DORA-GUARD-000.5',
    });
    const note = `${label}: ${nextVal ? 'เปิด' : 'ปิด'} [${enc.cipher.slice(0, 14)}]`;
    setStatusMsg(note);
    onLogAction(note);
  };

  const handleAddHidden = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = targetInput.trim();
    if (!clean) return;
    setHiddenAccounts((prev) => [clean, ...prev]);
    setTargetInput('');
    const note = `ย้าย "${clean}" ไปยังบัญชีที่ซ่อน`;
    setStatusMsg(note);
    onLogAction(note);
  };

  const moveToBlock = (acc: string) => {
    setHiddenAccounts((prev) => prev.filter((x) => x !== acc));
    setBlockedAccounts((prev) => [acc, ...prev]);
    const note = `ย้าย "${acc}" ไปยังบัญชีที่บล็อก`;
    setStatusMsg(note);
    onLogAction(note);
  };

  const restoreAccount = (acc: string, source: 'hidden' | 'blocked') => {
    if (source === 'hidden') setHiddenAccounts((prev) => prev.filter((x) => x !== acc));
    if (source === 'blocked') setBlockedAccounts((prev) => prev.filter((x) => x !== acc));
    const note = `คืนสถานะ "${acc}" กลับสู่รายชื่อปกติ`;
    setStatusMsg(note);
    onLogAction(note);
  };

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-extrabold text-slate-900">เพิ่มเพื่อนอัตโนมัติ</div>
          <div className="text-xs text-slate-500">
            ค้นหารายชื่อในเครื่องและเชื่อมผู้ดูแล/คนในครอบครัวอัตโนมัติ
          </div>
        </div>
        <button
          type="button"
          onClick={() => toggleSetting('เพิ่มเพื่อนอัตโนมัติ', !autoAdd, setAutoAdd)}
          className={`px-4 py-2 rounded-full text-xs font-extrabold transition ${
            autoAdd ? 'bg-[#06C755] text-white' : 'bg-white border border-slate-300 text-slate-700'
          }`}
        >
          {autoAdd ? 'เปิดอยู่' : 'ปิดอยู่'}
        </button>
      </div>

      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-extrabold text-slate-900">อนุญาตให้ผู้ใช้อื่นเพิ่มเป็นเพื่อน</div>
          <div className="text-xs text-slate-500">
            อนุญาตให้ค้นหาหรือเพิ่มบัญชีของ {userName} ผ่านเบอร์โทรหรือรหัสสมาชิก
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            toggleSetting('อนุญาตให้ผู้ใช้อื่นเพิ่มเป็นเพื่อน', !allowAddByPhone, setAllowAddByPhone)
          }
          className={`px-4 py-2 rounded-full text-xs font-extrabold transition ${
            allowAddByPhone
              ? 'bg-[#06C755] text-white'
              : 'bg-white border border-slate-300 text-slate-700'
          }`}
        >
          {allowAddByPhone ? 'เปิดอยู่' : 'ปิดอยู่'}
        </button>
      </div>

      <form onSubmit={handleAddHidden} className="flex gap-2">
        <input
          type="text"
          value={targetInput}
          onChange={(e) => setTargetInput(e.target.value)}
          placeholder="พิมพ์ชื่อหรือเบอร์บัญชีที่ต้องการซ่อน..."
          className="flex-1 min-h-[44px] px-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-[#06C755]"
        />
        <button
          type="submit"
          className="min-h-[44px] px-5 rounded-full bg-slate-900 text-white text-xs font-bold"
        >
          ซ่อนบัญชี
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2">
          <div className="text-xs font-extrabold text-slate-900">
            บัญชีที่ซ่อน ({hiddenAccounts.length})
          </div>
          {hiddenAccounts.length === 0 ? (
            <div className="text-xs text-slate-400">ไม่มีบัญชีที่ซ่อน</div>
          ) : (
            hiddenAccounts.map((acc) => (
              <div
                key={acc}
                className="p-2 rounded-xl bg-slate-50 flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-semibold text-slate-800 truncate">{acc}</span>
                <div className="flex gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => restoreAccount(acc, 'hidden')}
                    className="px-2 py-1 rounded-full bg-emerald-100 text-emerald-900 font-bold"
                  >
                    แสดง
                  </button>
                  <button
                    type="button"
                    onClick={() => moveToBlock(acc)}
                    className="px-2 py-1 rounded-full bg-rose-100 text-rose-800 font-bold"
                  >
                    บล็อก
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2">
          <div className="text-xs font-extrabold text-slate-900">
            บัญชีที่บล็อก ({blockedAccounts.length})
          </div>
          {blockedAccounts.length === 0 ? (
            <div className="text-xs text-slate-400">ไม่มีบัญชีที่บล็อก</div>
          ) : (
            blockedAccounts.map((acc) => (
              <div
                key={acc}
                className="p-2 rounded-xl bg-rose-50/60 flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-semibold text-rose-950 truncate">{acc}</span>
                <button
                  type="button"
                  onClick={() => restoreAccount(acc, 'blocked')}
                  className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-800 font-bold shrink-0"
                >
                  ปลดบล็อก
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="text-xs font-semibold text-emerald-800">{statusMsg}</div>
    </div>
  );
}
