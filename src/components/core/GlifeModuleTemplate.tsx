'use client';
import React from 'react';
import GlobalErrorBoundary from './GlobalErrorBoundary';

interface TemplateProps {
  icon: string;
  title: string;
  subtitle: string;
  badgeText?: string;
  accentColor?: 'pink' | 'emerald' | 'rose' | 'indigo' | 'amber';
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const BORDER_MAP: Record<string, string> = {
  pink: 'border-pink-500/30',
  emerald: 'border-emerald-500/30',
  rose: 'border-rose-500/40',
  indigo: 'border-indigo-500/30',
  amber: 'border-amber-500/30',
};

const TITLE_MAP: Record<string, string> = {
  pink: 'text-pink-300',
  emerald: 'text-emerald-300',
  rose: 'text-rose-300',
  indigo: 'text-indigo-300',
  amber: 'text-amber-300',
};

export default function GlifeModuleTemplate({
  icon,
  title,
  subtitle,
  badgeText = 'AES-256 Protected • Global Standard',
  accentColor = 'indigo',
  headerAction,
  children,
}: TemplateProps) {
  return (
    <GlobalErrorBoundary moduleName={title}>
      <section className={`max-w-2xl mx-auto rounded-3xl bg-slate-900/95 border ${BORDER_MAP[accentColor]} p-5 sm:p-7 shadow-2xl space-y-5`}>
        {/* แถบหัวข้อมาตรฐานเดียวกันทุกเมนู */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center text-xl shrink-0 shadow">
              {icon}
            </div>
            <div>
              <h2 className={`text-base sm:text-lg font-bold ${TITLE_MAP[accentColor]}`}>{title}</h2>
              <p className="text-xs text-slate-300 mt-0.5">{subtitle}</p>
            </div>
          </div>
          {headerAction && <div>{headerAction}</div>}
        </div>

        {/* พื้นที่เนื้อหาเฉพาะของแต่ละเมนู */}
        <div>{children}</div>

        {/* แถบมาตรฐานความปลอดภัยสากลท้ายทุกเมนู */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
          <span>🛡️ {badgeText}</span>
          <span>🌐 PDPA / GDPR / Global Care Ready</span>
        </div>
      </section>
    </GlobalErrorBoundary>
  );
}
