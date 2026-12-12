'use client';
import React from 'react';

interface State {
  hasError: boolean;
  errorText: string;
}

export default class GlobalErrorBoundary extends React.Component<{ children: React.ReactNode; moduleName?: string }, State> {
  constructor(props: { children: React.ReactNode; moduleName?: string }) {
    super(props);
    this.state = { hasError: false, errorText: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorText: error.message || 'Unexpected Module Error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-2xl mx-auto rounded-3xl bg-slate-900 border border-amber-500/40 p-6 text-center space-y-3 shadow-xl">
          <div className="text-2xl">🛡️</div>
          <h3 className="text-base font-bold text-amber-300">
            ระบบกู้คืนอัตโนมัติ ({this.props.moduleName || 'G-LIFE Module'})
          </h3>
          <p className="text-xs text-slate-300">
            ส่วนแสดงผลนี้พบข้อผิดพลาดชั่วคราว แต่ข้อมูลสุขภาพของคุณปลอดภัย 100% ค่ะ
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorText: '' })}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 text-xs font-bold"
          >
            🔄 กู้คืนและเปิดใช้งานเมนูนี้อีกครั้ง
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
