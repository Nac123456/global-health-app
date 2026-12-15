'use client';
import React, { useEffect, useRef, useState } from 'react';
import { glifeEncryptForDb } from '../core/GlifeGraphicTemplate';

export interface MimiCapturedMedia {
  id: string;
  sourceType: 'CAMERA_FACE_OR_SYMPTOM' | 'FILE_ATTACHMENT';
  label: string;
  previewUrl: string;
  timestampIso: string;
  cipherMeta: string;
}

interface Props {
  onAttachMedia: (media: MimiCapturedMedia) => void;
}

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

export default function MimiMediaAttachmentModule({ onAttachMedia }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraOpen, setCameraOpen] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mediaNote, setMediaNote] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');

  const stopCamera = () => {
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    } catch {
      // ปิดกล้องอย่างปลอดภัย
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      try {
        streamRef.current?.getTracks().forEach((t) => t.stop());
      } catch {
        // เคลียร์กล้องเมื่อออกจากหน้า
      }
    };
  }, []);

  const startCamera = async (mode: 'user' | 'environment') => {
    stopCamera();
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setStatusMsg('เบราว์เซอร์นี้ไม่รองรับการเปิดกล้องโดยตรง สามารถกด "แนบรูป/ไฟล์" แทนได้ค่ะ');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode },
        audio: false,
      });
      streamRef.current = stream;
      setFacingMode(mode);
      setCameraOpen(true);
      setStatusMsg(
        mode === 'user'
          ? 'เปิดกล้องหน้าเพื่อดูสีหน้า/ใบหน้าแล้ว กด "ถ่ายภาพส่งให้มีมี่" ได้เลยค่ะ'
          : 'เปิดกล้องหลังเพื่อถ่ายภาพอาการ/ผื่น/ยา/ผลตรวจแล้ว กด "ถ่ายภาพส่งให้มีมี่" ได้เลยค่ะ'
      );
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);
    } catch {
      setStatusMsg('ยังไม่ได้รับสิทธิ์กล้องหรือไม่มีกล้องในอุปกรณ์ กด "แนบรูป/ไฟล์" แทนได้เลยค่ะ');
    }
  };

  const handleCapturePhoto = () => {
    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;
      const w = video.videoWidth || 640;
      const h = video.videoHeight || 480;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      const nowIso = new Date().toISOString();
      const label =
        mediaNote.trim() ||
        (facingMode === 'user' ? 'ภาพถ่ายสีหน้า/ใบหน้าจากกล้อง' : 'ภาพถ่ายอาการ/จุดสังเกตจากกล้อง');

      const enc = glifeEncryptForDb(
        JSON.stringify({ label, source: facingMode, time: nowIso }),
        { channel: 'MIMI-CAMERA-MEDIA', guardToken: 'DORA-GUARD-000.5' }
      );

      onAttachMedia({
        id: `CAM-${Date.now()}`,
        sourceType: 'CAMERA_FACE_OR_SYMPTOM',
        label,
        previewUrl: dataUrl,
        timestampIso: nowIso,
        cipherMeta: enc.cipher,
      });

      setMediaNote('');
      setStatusMsg(`ถ่ายภาพ "${label}" และเข้ารหัสเตรียมส่งให้มีมี่เรียบร้อยแล้วค่ะ`);
      stopCamera();
    } catch {
      setStatusMsg('ถ่ายภาพไม่สำเร็จ ลองใหม่อีกครั้งหรือแนบไฟล์จากเครื่องได้เลยค่ะ');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_ATTACHMENT_BYTES) {
      setStatusMsg('ขนาดไฟล์เกิน 5 MB ค่ะ กรุณาเลือกไฟล์ที่เล็กลงหรือบีบอัดก่อนแนบนะคะ');
      return;
    }

    const nowIso = new Date().toISOString();
    const label = mediaNote.trim() || file.name;

    const enc = glifeEncryptForDb(
      JSON.stringify({ fileName: file.name, size: file.size, type: file.type, time: nowIso }),
      { channel: 'MIMI-FILE-ATTACH', guardToken: 'DORA-GUARD-000.5' }
    );

    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = typeof reader.result === 'string' ? reader.result : '';
      onAttachMedia({
        id: `FILE-${Date.now()}`,
        sourceType: 'FILE_ATTACHMENT',
        label,
        previewUrl: file.type.startsWith('image/') ? resultStr : '',
        timestampIso: nowIso,
        cipherMeta: enc.cipher,
      });
      setMediaNote('');
      setStatusMsg(`แนบไฟล์ "${label}" เรียบร้อยแล้วค่ะ`);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-slate-800">
          กล้องดูหน้า/อาการ & แนบรูป/ผลตรวจ (สูงสุด 5 MB)
        </span>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => (cameraOpen ? stopCamera() : startCamera('user'))}
            className="px-3 py-1.5 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-bold transition"
          >
            {cameraOpen ? 'ปิดกล้อง' : 'เปิดกล้องดูหน้า'}
          </button>
          <button
            type="button"
            onClick={() => startCamera('environment')}
            className="px-3 py-1.5 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-bold transition"
          >
            กล้องหลังถ่ายอาการ
          </button>
          <label className="px-3 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition">
            แนบรูป/ไฟล์
            <input
              type="file"
              accept="image/*,.pdf,.txt,.csv,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <input
        type="text"
        value={mediaNote}
        onChange={(e) => setMediaNote(e.target.value)}
        placeholder="หมายเหตุภาพหรือผลตรวจ (เช่น สีหน้าวันนี้ ผื่นที่แขน หรือผลตรวจล่าสุด)..."
        className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs text-[#111111] outline-none focus:border-[#06C755]"
      />

      {cameraOpen && (
        <div className="space-y-2.5">
          <div className="rounded-2xl overflow-hidden bg-black border border-slate-300">
            <video ref={videoRef} playsInline muted className="w-full max-h-60 object-cover" />
          </div>
          <canvas ref={canvasRef} className="hidden" />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCapturePhoto}
              className="px-4 py-2 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-bold transition"
            >
              ถ่ายภาพส่งให้มีมี่
            </button>
            <button
              type="button"
              onClick={() => startCamera(facingMode === 'user' ? 'environment' : 'user')}
              className="px-4 py-2 rounded-full bg-white border border-slate-200 text-slate-800 text-xs font-bold transition"
            >
              สลับกล้องหน้า/หลัง
            </button>
          </div>
        </div>
      )}

      {statusMsg && <div className="text-xs font-semibold text-[#06C755]">{statusMsg}</div>}
    </div>
  );
}