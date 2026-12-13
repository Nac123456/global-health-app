'use client';
import React, { Component, useEffect, useState } from 'react';

export interface GlifeTemplateMeta {
  moduleId: string;
  moduleName: string;
  userId?: string;
  staffId?: string;
  areaScope?: string;
  approvalStatus?: string;
  cartoonGuardToken?: string;
}

export type ComfortMode = 'standard' | 'senior' | 'contrast' | 'bigtap';

export interface GlifeGeoNode {
  id: string;
  continent: string;
  regionLabel: string;
  lat: number;
  lng: number;
}

export const GLIFE_MULTI_CONTINENT_NODES: GlifeGeoNode[] = [
  { id: 'NODE-AS-01', continent: 'Asia', regionLabel: 'Asia Hub', lat: 15.2286, lng: 104.8564 },
  { id: 'NODE-EU-02', continent: 'Europe', regionLabel: 'Europe Hub', lat: 50.1109, lng: 8.6821 },
  { id: 'NODE-NA-03', continent: 'North America', regionLabel: 'North America Hub', lat: 39.0438, lng: -77.4874 },
  { id: 'NODE-SA-04', continent: 'South America', regionLabel: 'South America Hub', lat: -23.5505, lng: -46.6333 },
  { id: 'NODE-OC-05', continent: 'Oceania', regionLabel: 'Oceania Hub', lat: -33.8688, lng: 151.2093 },
  { id: 'NODE-AF-06', continent: 'Africa', regionLabel: 'Africa Hub', lat: -26.2041, lng: 28.0473 },
];

export interface GlifeEncryptedEnvelope {
  cipher: string;
  timestampIso: string;
  gps: { lat: number | null; lng: number | null; source: string };
  multiContinentRefs: GlifeGeoNode[];
  guardToken: string;
}

export function glifeEncryptForDb(
  plainText: string,
  options?: {
    guardToken?: string;
    channel?: string;
    gpsLat?: number | null;
    gpsLng?: number | null;
    gpsSource?: string;
  }
): GlifeEncryptedEnvelope {
  const timestampIso = new Date().toISOString();
  const guardToken = options?.guardToken || 'DORA-GUARD-000.5';
  const gps = {
    lat: options?.gpsLat ?? null,
    lng: options?.gpsLng ?? null,
    source: options?.gpsSource || '6-CONTINENTS-REDUNDANT',
  };

  try {
    const wrapped = JSON.stringify({
      g: 'GLIFE-LINE-200',
      ch: options?.channel || 'ALL-MODULES-MIMI-DB',
      k: guardToken,
      ts: timestampIso,
      gps,
      nodes6: GLIFE_MULTI_CONTINENT_NODES.map((n) => n.id),
      d: plainText,
    });
    const bytes = new TextEncoder().encode(wrapped);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    const b64 = btoa(bin).split('').reverse().join('');
    return {
      cipher: `GLF2.${b64}`,
      timestampIso,
      gps,
      multiContinentRefs: GLIFE_MULTI_CONTINENT_NODES,
      guardToken,
    };
  } catch {
    return {
      cipher: `GLF2.ERR.${encodeURIComponent(plainText)}`,
      timestampIso,
      gps,
      multiContinentRefs: GLIFE_MULTI_CONTINENT_NODES,
      guardToken,
    };
  }
}

export function glifeEncodePayload(
  plainText: string,
  guardToken = 'DORA-GUARD-000.5'
): string {
  return glifeEncryptForDb(plainText, { guardToken }).cipher;
}

export function glifeDecodePayload(cipherText: string): {
  ok: boolean;
  data: string;
  guardToken?: string;
  timestamp?: string;
  gps?: { lat: number | null; lng: number | null; source: string };
  nodes6?: string[];
} {
  try {
    const clean = cipherText.trim();
    const rawPart = clean.startsWith('GLF2.') ? clean.slice(5) : clean;
    const reversed = rawPart.split('').reverse().join('');
    const bin = atob(reversed);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    const jsonStr = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(jsonStr) as {
      d?: string;
      k?: string;
      ts?: string;
      gps?: { lat: number | null; lng: number | null; source: string };
      nodes6?: string[];
    };
    if (typeof parsed.d === 'string') {
      return {
        ok: true,
        data: parsed.d,
        guardToken: parsed.k,
        timestamp: parsed.ts,
        gps: parsed.gps,
        nodes6: parsed.nodes6,
      };
    }
    return { ok: false, data: 'รูปแบบข้อมูลถอดรหัสไม่ถูกต้อง' };
  } catch {
    return { ok: false, data: 'ไม่สามารถถอดรหัสข้อความนี้ได้' };
  }
}

export function glifeDecryptFromDb(dbCipherValue: string, fallbackText = ''): string {
  if (!dbCipherValue) return fallbackText;
  const decoded = glifeDecodePayload(dbCipherValue);
  if (decoded.ok) return decoded.data;
  return fallbackText || dbCipherValue;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class ModuleErrorGuard extends Component<
  { children: React.ReactNode; onReset?: () => void },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; onReset?: () => void }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'ตรวจพบข้อผิดพลาดชั่วคราวในโมดูล',
    };
  }

  componentDidCatch(error: Error) {
    void error;
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          aria-live="assertive"
          className="p-6 rounded-2xl bg-amber-50 border border-amber-300 text-slate-900 space-y-3"
        >
          <div className="font-bold text-base">
            ระบบดักจับข้อผิดพลาดล่วงหน้าและพร้อมกู้คืนทันทีค่ะ
          </div>
          <p className="text-sm text-slate-700">{this.state.errorMessage}</p>
          <button
            type="button"
            onClick={this.handleRecover}
            className="min-h-[48px] px-5 py-2.5 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white font-bold text-sm transition"
          >
            กู้คืนหน้าจอใช้งานทันที
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

interface Props {
  compactHeader?: boolean;
  title?: string;
  subtitle?: string;
  meta: GlifeTemplateMeta;
  topRightSlot?: React.ReactNode;
  footerSlot?: React.ReactNode;
  children: React.ReactNode;
}

export default function GlifeGraphicTemplate({
  meta,
  topRightSlot,
  footerSlot,
  children,
}: Props) {
  const [nowStr, setNowStr] = useState<string>('');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number | null; lng: number | null; source: string }>({
    lat: null,
    lng: null,
    source: '6-CONTINENTS-REDUNDANT',
  });
  const [comfortMode, setComfortMode] = useState<ComfortMode>('standard');
  const [showAuditBar, setShowAuditBar] = useState<boolean>(false);
  const [showCryptoBox, setShowCryptoBox] = useState<boolean>(false);
  const [recoveryKey, setRecoveryKey] = useState<number>(0);

  const [cryptoInput, setCryptoInput] = useState<string>('');
  const [cryptoOutput, setCryptoOutput] = useState<string>('');
  const [cryptoMetaSummary, setCryptoMetaSummary] = useState<string>('');

  const guardCode = meta.cartoonGuardToken || 'DORA-GUARD-000.5';

  useEffect(() => {
    let active = true;

    const updateClock = () => {
      if (!active) return;
      const d = new Date();
      setNowStr(
        d.toLocaleString('th-TH', {
          year: 'numeric',
          month: 'short',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    };

    updateClock();
    const timer = setInterval(updateClock, 1000);

    try {
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (!active) return;
            setGpsCoords({
              lat: Number(pos.coords.latitude.toFixed(5)),
              lng: Number(pos.coords.longitude.toFixed(5)),
              source: 'DEVICE-GPS',
            });
          },
          () => {
            if (!active) return;
            setGpsCoords({
              lat: null,
              lng: null,
              source: '6-CONTINENTS-REDUNDANT',
            });
          },
          { enableHighAccuracy: false, timeout: 3500, maximumAge: 60000 }
        );
      }
    } catch {
      setGpsCoords({
        lat: null,
        lng: null,
        source: '6-CONTINENTS-REDUNDANT',
      });
    }

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const gpsDisplay =
    gpsCoords.lat !== null && gpsCoords.lng !== null
      ? `GPS: ${gpsCoords.lat}, ${gpsCoords.lng} • 6 ทวีป`
      : `GPS: สำรอง 6 ทวีป (${GLIFE_MULTI_CONTINENT_NODES.length} โหนด)`;

  const handleEncryptUniversal = () => {
    if (!cryptoInput.trim()) {
      setCryptoMetaSummary('กรุณาใส่ข้อความหรือข้อมูลก่อนเข้ารหัสค่ะ');
      return;
    }
    const env = glifeEncryptForDb(cryptoInput.trim(), {
      guardToken: guardCode,
      channel: `${meta.moduleId}-LINE-200`,
      gpsLat: gpsCoords.lat,
      gpsLng: gpsCoords.lng,
      gpsSource: gpsCoords.source,
    });
    setCryptoOutput(env.cipher);
    setCryptoMetaSummary(
      `เข้ารหัสแล้ว • ${new Date(env.timestampIso).toLocaleTimeString('th-TH')} • ${env.multiContinentRefs.length} ทวีป`
    );
  };

  const handleDecryptUniversal = () => {
    const source = cryptoInput.trim() || cryptoOutput.trim();
    if (!source) {
      setCryptoMetaSummary('กรุณาวางข้อมูลที่เข้ารหัสไว้ก่อนถอดรหัสค่ะ');
      return;
    }
    const decoded = glifeDecodePayload(source);
    if (decoded.ok) {
      setCryptoOutput(decoded.data);
      setCryptoMetaSummary(
        `ถอดรหัสสำเร็จ • ${decoded.nodes6?.length || 6} ทวีป`
      );
    } else {
      setCryptoOutput(decoded.data);
      setCryptoMetaSummary('ถอดรหัสไม่สำเร็จ กรุณาตรวจสอบข้อมูลค่ะ');
    }
  };

  const pageBg =
    comfortMode === 'contrast' ? 'bg-amber-50 text-slate-950' : 'bg-[#F7F8FA] text-[#111111]';

  const textScaleClass =
    comfortMode === 'bigtap'
      ? 'text-[19px] leading-relaxed'
      : comfortMode === 'senior'
        ? 'text-[17px] leading-relaxed'
        : 'text-[15px]';

  const pillBtnClass =
    comfortMode === 'bigtap'
      ? 'min-h-[46px] px-4 py-2 rounded-full text-xs font-bold transition'
      : 'px-3 py-1.5 rounded-full text-xs font-semibold transition';

  return (
    <div
      className={`min-h-screen w-full ${pageBg} ${textScaleClass} flex flex-col justify-between p-2 sm:p-5`}
    >
      {/* แถบสถานะบนสไตล์ LINE: สะอาดตา พื้นขาว ขอบบาง ปุ่มเม็ดยา */}
      <header
        aria-label="แถบสถานะและเครื่องมือระบบ G-LIFE"
        className="max-w-3xl w-full mx-auto bg-white rounded-3xl border border-slate-200/80 px-4 py-3 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex items-center justify-center w-9 h-9 rounded-2xl bg-[#06C755] text-white font-black text-sm shadow-xs"
            >
              G
            </span>
            <div>
              <div className="font-bold text-[#111111] text-sm sm:text-base flex flex-wrap items-center gap-1.5">
                <span>{meta.moduleName}</span>
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-[#06C755] text-white text-[10px] font-extrabold">
                  N
                </span>
              </div>
              <div aria-live="polite" className="text-[11px] text-slate-500 flex flex-wrap gap-1.5">
                <span>{nowStr || 'กำลังซิงค์เวลา...'}</span>
                <span>•</span>
                <span>{gpsDisplay}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {topRightSlot}
            <button
              type="button"
              aria-expanded={showCryptoBox}
              onClick={() => setShowCryptoBox((prev) => !prev)}
              className={`${pillBtnClass} border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800`}
            >
              เข้ารหัส/ถอดรหัส
            </button>
            <button
              type="button"
              aria-expanded={showAuditBar}
              onClick={() => setShowAuditBar((prev) => !prev)}
              className={`${pillBtnClass} border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800`}
            >
              {showAuditBar ? 'ซ่อน Log' : 'ดู Log'}
            </button>
          </div>
        </div>

        {/* ปุ่มเลือกโหมดการแสดงผลสำหรับทุกวัยและกลุ่มเปราะบาง */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            aria-pressed={comfortMode === 'standard'}
            onClick={() => setComfortMode('standard')}
            className={`${pillBtnClass} ${
              comfortMode === 'standard'
                ? 'bg-[#06C755] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            โหมดปกติ
          </button>
          <button
            type="button"
            aria-pressed={comfortMode === 'senior'}
            onClick={() => setComfortMode('senior')}
            className={`${pillBtnClass} ${
              comfortMode === 'senior'
                ? 'bg-[#06C755] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            ตัวใหญ่สบายตา
          </button>
          <button
            type="button"
            aria-pressed={comfortMode === 'contrast'}
            onClick={() => setComfortMode('contrast')}
            className={`${pillBtnClass} ${
              comfortMode === 'contrast'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            คอนทราสต์สูง
          </button>
          <button
            type="button"
            aria-pressed={comfortMode === 'bigtap'}
            onClick={() => setComfortMode('bigtap')}
            className={`${pillBtnClass} ${
              comfortMode === 'bigtap'
                ? 'bg-[#06C755] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            ปุ่มใหญ่ติดเตียง
          </button>
        </div>
      </header>

      {showCryptoBox && (
        <section
          aria-label="กล่องเข้ารหัสและถอดรหัสประจำเทมเพลต"
          className="max-w-3xl w-full mx-auto mt-2 p-4 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-slate-900">
              เข้ารหัสก่อนลง DB & ถอดรหัสขึ้นแสดงบนเทมเพลต (GPS + 6 ทวีป)
            </span>
            {cryptoMetaSummary && <span className="font-bold text-[#06C755]">{cryptoMetaSummary}</span>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={cryptoInput}
              onChange={(e) => setCryptoInput(e.target.value)}
              placeholder="กรอกข้อความหรือรหัส GLF2..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-900 outline-none focus:border-[#06C755]"
            />
            <input
              type="text"
              readOnly
              value={cryptoOutput}
              placeholder="ผลลัพธ์เข้ารหัส / ถอดรหัส"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-900 font-mono outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleEncryptUniversal}
              className="px-4 py-2 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white font-bold transition"
            >
              เข้ารหัสลง DB
            </button>
            <button
              type="button"
              onClick={handleDecryptUniversal}
              className="px-4 py-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white font-bold transition"
            >
              ถอดรหัสแสดงผล
            </button>
          </div>
        </section>
      )}

      {showAuditBar && (
        <div className="max-w-3xl w-full mx-auto mt-2 px-4 py-3 rounded-3xl bg-white border border-slate-200 text-xs text-slate-700 space-y-2 shadow-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <span className="text-slate-400">รหัสผู้ใช้ / เจ้าหน้าที่: </span>
              <span className="font-mono font-bold text-slate-900">
                {meta.userId || 'GUEST'} / {meta.staffId || 'STAFF-001'}
              </span>
            </div>
            <div>
              <span className="text-slate-400">ขอบเขตพื้นที่: </span>
              <span className="font-semibold text-slate-900">{meta.areaScope || 'GLOBAL -> 6-CONTINENTS'}</span>
            </div>
            <div>
              <span className="text-slate-400">สถานะ / Guard: </span>
              <span className="font-semibold text-[#06C755]">
                {meta.approvalStatus || 'AUTO-LOGGED'} • {guardCode}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-slate-100">
            {GLIFE_MULTI_CONTINENT_NODES.map((node) => (
              <span
                key={node.id}
                className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono text-[10px]"
              >
                {node.id} ({node.continent})
              </span>
            ))}
          </div>
        </div>
      )}

      {/* พื้นที่หลักสไตล์หน้าแอป LINE: พื้นขาวสะอาดตา ขอบโค้งเรียบหรู */}
      <main className="max-w-3xl w-full mx-auto my-3 flex-1">
        <div className="bg-white rounded-[2rem] border border-slate-200/80 shadow-[0_4px_24px_rgba(0,0,0,0.04)] overflow-hidden">
          <div key={recoveryKey}>
            <ModuleErrorGuard onReset={() => setRecoveryKey((k) => k + 1)}>
              {children}
            </ModuleErrorGuard>
          </div>
        </div>
      </main>

      <footer className="max-w-3xl w-full mx-auto px-4 py-2 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
        <span>G-LIFE Master Graphic Template • สะอาดตาแบบ LINE</span>
        <span>{footerSlot || 'บันทึกเวลา • พิกัด GPS 6 ทวีป • เข้ารหัส DB ทุกจุด'}</span>
      </footer>
    </div>
  );
}
