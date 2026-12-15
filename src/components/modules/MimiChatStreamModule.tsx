'use client';
import React, { useState } from 'react';
import { glifeDecryptFromDb } from '../core/GlifeGraphicTemplate';

export interface MimiHybridMessage {
  id: string;
  sender: 'mimi' | 'user';
  sourceUsed: string;
  timeStr: string;
  learnedBadge: string;
  mediaPreviewUrl?: string;
  mediaLabel?: string;
  cipherText: string;
}

interface Props {
  messages: MimiHybridMessage[];
  isSending: boolean;
  onSpeakMessage: (plainText: string) => void;
}

export default function MimiChatStreamModule({
  messages,
  isSending,
  onSpeakMessage,
}: Props) {
  const [activeSpeakingId, setActiveSpeakingId] = useState<string | null>(null);

  const handleToggleSpeak = (msgId: string, plainText: string) => {
    if (activeSpeakingId === msgId) {
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // กันเออเร่อเสียง
      }
      setActiveSpeakingId(null);
      return;
    }

    setActiveSpeakingId(msgId);
    onSpeakMessage(plainText);
  };

  return (
    <div
      aria-live="polite"
      className="min-h-[220px] max-h-[340px] overflow-y-auto p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
    >
      {messages.map((item) => {
        const plainText = glifeDecryptFromDb(item.cipherText);
        const isMimi = item.sender === 'mimi';
        const isSpeakingThis = activeSpeakingId === item.id;

        return (
          <div
            key={item.id}
            className={`flex flex-col ${isMimi ? 'items-start' : 'items-end'}`}
          >
            <div
              className={`max-w-[85%] p-3.5 rounded-2xl text-sm space-y-1.5 ${
                isMimi
                  ? 'bg-white border border-slate-200 text-[#111111]'
                  : 'bg-[#06C755] text-white'
              }`}
            >
              {item.mediaPreviewUrl && (
                <img
                  src={item.mediaPreviewUrl}
                  alt={item.mediaLabel || 'ภาพแนบ'}
                  className="max-h-44 rounded-xl object-cover border border-black/10"
                />
              )}
              {item.mediaLabel && (
                <div className="text-[11px] font-bold opacity-90">
                  แนบ: {item.mediaLabel}
                </div>
              )}
              <p className="leading-relaxed whitespace-pre-line">{plainText}</p>
              <div
                className={`text-[10px] flex items-center justify-between gap-2 pt-1 ${
                  isMimi ? 'text-slate-400' : 'text-emerald-50'
                }`}
              >
                <span>{item.timeStr}</span>
                <span>{item.learnedBadge}</span>
                {isMimi && (
                  <button
                    type="button"
                    onClick={() => handleToggleSpeak(item.id, plainText)}
                    className={`px-2 py-0.5 rounded-full font-bold transition ${
                      isSpeakingThis
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-[#06C755]/15 hover:bg-[#06C755]/25 text-[#06C755]'
                    }`}
                  >
                    {isSpeakingThis ? 'หยุดฟัง' : 'ลำโพงฟัง'}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
      {isSending && (
        <div className="text-xs text-slate-500 font-medium">
          มีมี่กำลังประมวลผลและเตรียมคำตอบดูแลเชิงรุกอยู่ค่ะ...
        </div>
      )}
    </div>
  );
}