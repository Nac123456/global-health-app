'use client';
import React, { useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}
interface SpeechRecognitionResultLike {
  0?: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results?: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

interface Props {
  speakerLoudEnabled: boolean;
  onToggleSpeakerLoud: () => void;
  onSpokenTranscript: (transcript: string, breathHint: string) => void;
}

export default function MimiVoiceBreathModule({
  speakerLoudEnabled,
  onToggleSpeakerLoud,
  onSpokenTranscript,
}: Props) {
  const recRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [listening, setListening] = useState<boolean>(false);
  const [breathMonitoring, setBreathMonitoring] = useState<boolean>(false);
  const [breathStatus, setBreathStatus] = useState<string>('ยังไม่ได้เปิดจับจังหวะหายใจ/เสียงพูด');
  const [voiceNote, setVoiceNote] = useState<string>('');

  const stopBreathMonitor = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    try {
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      void audioCtxRef.current?.close();
      audioCtxRef.current = null;
    } catch {
      // ปิดไมค์อย่างปลอดภัย
    }
    setBreathMonitoring(false);
  };

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ปิดการฟังเสียงเมื่อออกจากหน้า
      }
      stopBreathMonitor();
    };
  }, []);

  const startBreathMonitor = async () => {
    stopBreathMonitor();
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setBreathStatus('ไม่พบไมโครโฟนสำหรับจับจังหวะเสียง/หายใจในอุปกรณ์นี้ค่ะ');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      micStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      let highBreathCount = 0;
      let tickCount = 0;

      setBreathMonitoring(true);
      setBreathStatus('กำลังสังเกตจังหวะเสียงพูดและการหายใจเบื้องต้น...');

      const loop = () => {
        if (!audioCtxRef.current) return;
        analyser.getByteFrequencyData(dataArr);
        let sum = 0;
        for (let i = 0; i < dataArr.length; i += 1) {
          sum += dataArr[i];
        }
        const avg = sum / dataArr.length;
        tickCount += 1;
        if (avg > 45) highBreathCount += 1;

        if (tickCount % 30 === 0) {
          const ratio = highBreathCount / Math.max(1, tickCount);
          if (ratio > 0.45) {
            setBreathStatus('สังเกตเห็นจังหวะลมหายใจ/เสียงค่อนข้างถี่หรือแรง — ควรพักหายใจช้า ๆ นะคะ');
          } else if (avg < 8) {
            setBreathStatus('บรรยากาศเงียบหรือเสียงพูดค่อนข้างเบา — มีมี่พร้อมรับฟังเสมอค่ะ');
          } else {
            setBreathStatus('จังหวะเสียงและลมหายใจเบื้องต้นอยู่ในเกณฑ์ผ่อนคลายค่ะ');
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setBreathStatus('ยังไม่ได้รับสิทธิ์ไมโครโฟนสำหรับสังเกตเสียง/การหายใจค่ะ');
    }
  };

  const toggleVoiceInput = () => {
    if (listening) {
      try {
        recRef.current?.stop();
      } catch {
        // หยุดฟัง
      }
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setVoiceNote('เบราว์เซอร์นี้ไม่รองรับการพิมพ์ด้วยเสียงโดยตรง พิมพ์หรือใช้ปุ่มด่วนได้ค่ะ');
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'th-TH';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (ev) => {
        const spoken = String(ev?.results?.[0]?.[0]?.transcript || '').trim();
        if (spoken) {
          setVoiceNote(`ได้ยินว่า: "${spoken}"`);
          onSpokenTranscript(spoken, breathStatus);
        }
      };
      rec.onerror = () => {
        setVoiceNote('ฟังเสียงไม่ชัด ลองพูดอีกครั้งหรือพิมพ์ข้อความได้เลยค่ะ');
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };
      recRef.current = rec;
      setListening(true);
      setVoiceNote('กำลังฟังเสียงพูดของคุณอยู่ค่ะ...');
      rec.start();
    } catch {
      setVoiceNote('ไม่สามารถเปิดไมค์พูดคุยได้ในขณะนี้ค่ะ');
      setListening(false);
    }
  };

  return (
    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-slate-800">
          เสียงพูด • จังหวะหายใจ • เปิดลำโพงคุย
        </span>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
              listening
                ? 'bg-rose-600 text-white'
                : 'bg-[#06C755] hover:bg-[#05b34c] text-white'
            }`}
          >
            {listening ? 'หยุดฟังเสียง' : 'พูดคุยด้วยเสียง'}
          </button>

          <button
            type="button"
            onClick={() => (breathMonitoring ? stopBreathMonitor() : startBreathMonitor())}
            className="px-3 py-1.5 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-bold transition"
          >
            {breathMonitoring ? 'หยุดจับหายใจ' : 'สังเกตการหายใจ'}
          </button>

          <button
            type="button"
            onClick={onToggleSpeakerLoud}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
              speakerLoudEnabled
                ? 'bg-slate-900 text-white'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {speakerLoudEnabled ? 'เปิดลำโพงคุย: เปิด' : 'เปิดลำโพงคุย: ปิด'}
          </button>
        </div>
      </div>

      <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <span>{breathStatus}</span>
        {voiceNote && <span className="font-bold text-[#06C755]">{voiceNote}</span>}
      </div>
    </div>
  );
}
