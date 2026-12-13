'use client';
import React from 'react';
import GlobalErrorBoundary from './GlobalErrorBoundary';

export interface TemplateNavTab {
  id: string;
  label: string;
  active?: boolean;
  onClick: () => void;
}

interface TemplateProps {
  icon?: string;
  title: string;
  subtitle?: string;
  tabs?: TemplateNavTab[];
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

export default function GlifeModuleTemplate({
  icon = '💖',
  title,
  subtitle,
  tabs,
  headerRight,
  children,
}: TemplateProps) {
  return (
    <GlobalErrorBoundary moduleName={title}>
      <section className="max-w-xl mx-auto rounded-3xl bg-slate-900/95 border border-slate-800 shadow-2xl overflow-hidden">
        {/* แถบหัวข้อสะอาดตา */}
        <div className="px-4 py-3.5 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xl shrink-0">{icon}</span>
            <div className="truncate">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">{title}</h2>
              {subtitle && <p className="text-[11px] text-slate-400 truncate">{subtitle}</p>}
            </div>
          </div>
          {headerRight && <div className="shrink-0">{headerRight}</div>}
        </div>

        {/* แถบกดเปลี่ยนเมนูบนเทมเพลต */}
        {tabs && tabs.length > 0 && (
          <div className="px-3 py-2 bg-slate-950/60 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={t.onClick}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                  t.active
                    ? 'bg-pink-600 text-white shadow'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* พื้นที่เนื้อหาหลัก */}
        <div className="p-4">{children}</div>

        {/* ท้ายเทมเพลต: แสดงเฉพาะชื่อระบบตรงกลางอย่างเรียบหรู */}
        <div className="py-2.5 px-4 bg-slate-950/70 border-t border-slate-800/60 text-center">
          <span className="text-[11px] font-semibold tracking-wider text-slate-400">
            G-LIFE Global Healthcare
          </span>
        </div>
      </section>
    </GlobalErrorBoundary>
  );
}