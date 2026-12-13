'use client';
import React, { useState } from 'react';
import GlifeGraphicTemplate from '../core/GlifeGraphicTemplate';
import { createDbAndLogEntry, MimiDbAndLogEntry } from './MimiChatEngine';
import FrontFriendsMenuModule from './front/FrontFriendsMenuModule';
import FrontCoinsAndBackupMenuModule from './front/FrontCoinsAndBackupMenuModule';
import FrontMediaChatCallMenuModule, { MediaFocusSection } from './front/FrontMediaChatCallMenuModule';
import FrontHomePrivacyHelpMenuModule, { HomePrivacyTab } from './front/FrontHomePrivacyHelpMenuModule';
import FrontProfileAccountMenuModule from './front/FrontProfileAccountMenuModule';
import FrontAppLabsIconMenuModule from './front/FrontAppLabsIconMenuModule';
import FrontHealthCareSosMenuModule from './front/FrontHealthCareSosMenuModule';

type MenuRowId =
  | 'PROFILE'
  | 'ACCOUNT'
  | 'ICON_APP'
  | 'COINS'
  | 'NOTIFY'
  | 'MEDIA'
  | 'CHAT'
  | 'CALL'
  | 'ALBUM'
  | 'FRIENDS'
  | 'HOME'
  | 'LANGUAGE'
  | 'LABS'
  | 'HEALTH_SOS'
  | 'PRIVACY_POLICY'
  | 'PRIVACY_CENTER'
  | 'NOTICE'
  | 'HELP'
  | 'ABOUT';

interface Props {
  userId?: string;
  staffId?: string;
  userName?: string;
  onBackToMimi?: () => void;
  onOpenAuthProfile?: () => void;
}

const MENU_ROWS: Array<{ id: MenuRowId; title: string; badge?: string; section?: string }> = [
  { id: 'PROFILE', title: 'โปรไฟล์ & โปรไฟล์เสริม', section: 'บัญชี & ดูแล' },
  { id: 'ACCOUNT', title: 'บัญชี & ความปลอดภัย' },
  { id: 'ICON_APP', title: 'ไอคอนแอป', badge: 'N' },
  { id: 'COINS', title: 'เหรียญ & สำรองข้อมูล' },
  { id: 'NOTIFY', title: 'การแจ้งเตือน', section: 'ทั่วไป' },
  { id: 'MEDIA', title: 'รูป & วิดีโอ' },
  { id: 'CHAT', title: 'แชท' },
  { id: 'CALL', title: 'โทร' },
  { id: 'ALBUM', title: 'อัลบั้ม & สิทธิประโยชน์' },
  { id: 'FRIENDS', title: 'เพื่อน & ผู้ดูแล' },
  { id: 'HOME', title: 'หน้าหลัก' },
  { id: 'LANGUAGE', title: 'ภาษา (Language)' },
  { id: 'LABS', title: 'G-LIFE Labs', badge: 'N' },
  { id: 'HEALTH_SOS', title: 'คัดกรอง • ยา • SOS', badge: 'N' },
  { id: 'PRIVACY_POLICY', title: 'นโยบายความเป็นส่วนตัว', section: 'ข้อมูลเกี่ยวกับแอป' },
  { id: 'PRIVACY_CENTER', title: 'ศูนย์ความเป็นส่วนตัว' },
  { id: 'NOTICE', title: 'ประกาศ', badge: 'N' },
  { id: 'HELP', title: 'ศูนย์ช่วยเหลือ' },
  { id: 'ABOUT', title: 'เกี่ยวกับ G-LIFE' },
];

export default function GlifeFrontMenuHubModule({
  userId = 'USR-001',
  staffId = 'STAFF-001',
  userName = 'พี่ก้อง',
  onBackToMimi,
  onOpenAuthProfile,
}: Props) {
  const [selectedRow, setSelectedRow] = useState<MenuRowId | null>(null);
  const [frontLogs, setFrontLogs] = useState<MimiDbAndLogEntry[]>([]);
  const [statusNote, setStatusNote] = useState<string>('กดเลือกเมนูด้านล่างเพื่อเปิดใช้งานได้ครบทุกหัวข้อ');

  const logAction = (detail: string) => {
    const entry = createDbAndLogEntry({
      eventType: 'CHAT_TURN',
      userId,
      userName,
      relationRole: 'หน้าบ้าน G-LIFE',
      detailSummary: `[FRONT-MENU] ${detail}`,
      channel: 'GLIFE-FRONT-HUB-LOG',
    });
    setFrontLogs((prev) => {
      const next = [entry, ...prev];
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem('glife_front_logs_v1', JSON.stringify(next.slice(0, 200)));
        }
      } catch {}
      return next;
    });
    setStatusNote(detail);
  };

  const openRow = (rowId: MenuRowId, title: string) => {
    setSelectedRow(rowId);
    logAction(`เปิดเมนู: ${title}`);
  };

  return (
    <GlifeGraphicTemplate
      compactHeader
      meta={{
        moduleId: 'MOD-FRONT-HUB-300',
        moduleName: 'G-LIFE • ศูนย์รวมเมนูหน้าบ้าน (ครบทุกหมวด)',
        userId,
        staffId,
        areaScope: 'GLOBAL -> 6-CONTINENTS -> FRONT-MENUS',
        approvalStatus: statusNote,
        cartoonGuardToken: 'DORA-GUARD-000.5',
      }}
      topRightSlot={
        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenAuthProfile && (
            <button
              type="button"
              onClick={onOpenAuthProfile}
              className="px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 transition"
            >
              สมัคร/แก้ไขสมาชิก
            </button>
          )}
          {onBackToMimi && (
            <button
              type="button"
              onClick={onBackToMimi}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#06C755] hover:bg-[#05b34c] text-white transition"
            >
              กลับหน้ามีมี่
            </button>
          )}
        </div>
      }
      footerSlot={`บันทึกกิจกรรมหน้าบ้าน: ${frontLogs.length} รายการ • ครบทุกเมนูหน้าบ้าน`}
    >
      <div className="bg-white text-[#111111] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <div className="font-extrabold text-base text-slate-900">
              {selectedRow ? '< ย้อนกลับรายการตั้งค่า' : `ตั้งค่า (${userName})`}
            </div>
            <div className="text-xs text-slate-500">{statusNote}</div>
          </div>
          {selectedRow ? (
            <button
              type="button"
              onClick={() => setSelectedRow(null)}
              className="px-3.5 py-1.5 rounded-full bg-slate-900 text-white text-xs font-bold"
            >
              ดูรายการทั้งหมด
            </button>
          ) : (
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              Log {frontLogs.length} รายการ
            </span>
          )}
        </div>

        {!selectedRow ? (
          <div className="divide-y divide-slate-100">
            {MENU_ROWS.map((item) => (
              <div key={item.id}>
                {item.section && (
                  <div className="pt-3 pb-1 text-xs font-extrabold text-slate-400">
                    {item.section}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => openRow(item.id, item.title)}
                  className="w-full py-3 px-1 flex items-center justify-between gap-2 text-left hover:bg-slate-50 rounded-xl transition"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{item.title}</span>
                    {item.badge && (
                      <span className="w-4 h-4 rounded-full bg-[#06C755] text-white text-[10px] font-extrabold inline-flex items-center justify-center">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span className="text-slate-400 font-bold text-sm">{'>'}</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="pt-1">
            {(selectedRow === 'PROFILE' || selectedRow === 'ACCOUNT') && (
              <FrontProfileAccountMenuModule userName={userName} onLogAction={logAction} />
            )}
            {selectedRow === 'FRIENDS' && (
              <FrontFriendsMenuModule userName={userName} onLogAction={logAction} />
            )}
            {selectedRow === 'COINS' && (
              <FrontCoinsAndBackupMenuModule userName={userName} onLogAction={logAction} />
            )}
            {(selectedRow === 'NOTIFY' ||
              selectedRow === 'MEDIA' ||
              selectedRow === 'CHAT' ||
              selectedRow === 'CALL' ||
              selectedRow === 'ALBUM') && (
              <FrontMediaChatCallMenuModule
  userName={userName}
  onLogAction={logAction}
  initialFocus={
    (selectedRow === 'NOTIFY'
      ? 'NOTIFY'
      : selectedRow === 'MEDIA'
      ? 'MEDIA'
      : selectedRow === 'CHAT'
      ? 'CHAT'
      : selectedRow === 'ALBUM'
      ? 'ALBUM'
      : 'CALL') as MediaFocusSection
  }
/>
            )}
            {(selectedRow === 'ICON_APP' || selectedRow === 'LABS') && (
              <FrontAppLabsIconMenuModule userName={userName} onLogAction={logAction} />
            )}
            {selectedRow === 'HEALTH_SOS' && (
              <FrontHealthCareSosMenuModule userName={userName} onLogAction={logAction} />
            )}
            {(selectedRow === 'HOME' ||
              selectedRow === 'LANGUAGE' ||
              selectedRow === 'PRIVACY_POLICY' ||
              selectedRow === 'PRIVACY_CENTER' ||
              selectedRow === 'NOTICE' ||
              selectedRow === 'HELP' ||
              selectedRow === 'ABOUT') && (
              <FrontHomePrivacyHelpMenuModule
  userName={userName}
  onLogAction={logAction}
  initialTab={
    (selectedRow === 'PRIVACY_POLICY' || selectedRow === 'PRIVACY_CENTER'
      ? 'PRIVACY'
      : selectedRow === 'HELP'
      ? 'HELP'
      : selectedRow === 'ABOUT'
      ? 'ABOUT'
      : 'ANNOUNCEMENT') as HomePrivacyTab
  }
/>
            )}
          </div>
        )}
      </div>
    </GlifeGraphicTemplate>
  );
}


