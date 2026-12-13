'use client';
import React, { useEffect, useState } from 'react';

export type MediaFocusSection = 'NOTIFY' | 'MEDIA' | 'CHAT' | 'CALL' | 'ALBUM';

interface Props {
  userName: string;
  onLogAction: (detail: string) => void;
  initialFocus?: MediaFocusSection;
}

export default function FrontMediaChatCallMenuModule({
  userName,
  onLogAction,
  initialFocus = 'CALL',
}: Props) {
  const [notifyEnabled, setNotifyEnabled] = useState<boolean>(true);
  const [mediaQuality, setMediaQuality] = useState<'STANDARD' | 'HIGH_CLEAR'>('HIGH_CLEAR');
  const [chatBubbleMode, setChatBubbleMode] = useState<'LINE_CLEAN' | 'BIG_TEXT_CARE'>('LINE_CLEAN');
  const [focusSection, setFocusSection] = useState<MediaFocusSection>(initialFocus);
  const [albums, setAlbums] = useState<string[]>([
    'อัลบั้มเช็กสีหน้า & การพักผ่อน',
    'อัลบั้มคู่มือดูแลผู้สูงอายุในบ้าน',
  ]);
  const [albumName, setAlbumName] = useState<string>('');
  const [callStatus, setCallStatus] = useState<string>('พร้อมโทรปรึกษา/สายดูแล');

  useEffect(() => {
    setFocusSection(initialFocus);
  }, [initialFocus]);

  const handleCreateAlbum = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = albumName.trim();
    if (!clean) return;
    setAlbums((prev) => [clean, ...prev]);
    setAlbumName('');
    onLogAction(`สร้างอัลบั้มใหม่: "${clean}"`);
  };

  const handleTestCall = (channelLabel: string) => {
    const msg = `เริ่มเซสชัน${channelLabel} สำหรับ ${userName} พร้อมบันทึก Log แล้วค่ะ`;
    setCallStatus(msg);
    onLogAction(msg);
  };

  const cardClass = (sec: MediaFocusSection) =>
    focusSection === sec
      ? 'p-3.5 rounded-2xl border-2 border-[#06C755] bg-emerald-50/60 transition'
      : 'p-3.5 rounded-2xl bg-slate-50 border border-slate-200 transition';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => {
            setFocusSection('NOTIFY');
            const next = !notifyEnabled;
            setNotifyEnabled(next);
            onLogAction(`การแจ้งเตือน: ${next ? 'เปิด' : 'ปิด'}`);
          }}
          className={`${cardClass('NOTIFY')} text-left space-y-1`}
        >
          <div className="text-xs font-extrabold text-slate-900">การแจ้งเตือน</div>
          <div className="text-xs font-bold text-[#06C755]">
            {notifyEnabled ? 'เปิดรับแจ้งเตือน' : 'ปิดเสียงแจ้งเตือน'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setFocusSection('MEDIA');
            const next = mediaQuality === 'HIGH_CLEAR' ? 'STANDARD' : 'HIGH_CLEAR';
            setMediaQuality(next);
            onLogAction(`คุณภาพรูป & วิดีโอ: ${next}`);
          }}
          className={`${cardClass('MEDIA')} text-left space-y-1`}
        >
          <div className="text-xs font-extrabold text-slate-900">รูป & วิดีโอ</div>
          <div className="text-xs font-bold text-slate-700">
            {mediaQuality === 'HIGH_CLEAR' ? 'คมชัดสูง (ดูอาการชัด)' : 'ประหยัดดาต้า'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setFocusSection('CHAT');
            const next = chatBubbleMode === 'LINE_CLEAN' ? 'BIG_TEXT_CARE' : 'LINE_CLEAN';
            setChatBubbleMode(next);
            onLogAction(`รูปแบบแชท: ${next}`);
          }}
          className={`${cardClass('CHAT')} text-left space-y-1`}
        >
          <div className="text-xs font-extrabold text-slate-900">แชท</div>
          <div className="text-xs font-bold text-slate-700">
            {chatBubbleMode === 'LINE_CLEAN' ? 'คลีนสไตล์ LINE' : 'ตัวอักษรใหญ่ดูแลง่าย'}
          </div>
        </button>
      </div>

      <div className={cardClass('CALL')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-extrabold text-slate-900">โทร & สายดูแล</div>
            <div className="text-xs text-slate-600">{callStatus}</div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setFocusSection('CALL');
                handleTestCall('โทรเสียงกับมีมี่');
              }}
              className="px-3.5 py-2 rounded-full bg-[#06C755] text-white text-xs font-extrabold"
            >
              โทรเสียง
            </button>
            <button
              type="button"
              onClick={() => {
                setFocusSection('CALL');
                handleTestCall('สายด่วนผู้ดูแลประจำ');
              }}
              className="px-3.5 py-2 rounded-full bg-slate-900 text-white text-xs font-extrabold"
            >
              สายผู้ดูแล
            </button>
          </div>
        </div>
      </div>

      <div className={`${cardClass('ALBUM')} space-y-2.5`}>
        <div className="text-sm font-extrabold text-slate-900">
          อัลบั้ม & สิทธิประโยชน์ ({albums.length})
        </div>
        <form onSubmit={handleCreateAlbum} className="flex gap-2">
          <input
            type="text"
            value={albumName}
            onChange={(e) => setAlbumName(e.target.value)}
            placeholder="ตั้งชื่ออัลบั้มใหม่..."
            className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none focus:border-[#06C755]"
          />
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-full bg-slate-900 text-white text-xs font-bold"
          >
            เพิ่มอัลบั้ม
          </button>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {albums.map((alb) => (
            <span
              key={alb}
              className="px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            >
              {alb}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
