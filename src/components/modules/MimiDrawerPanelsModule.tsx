'use client';
import React, { useState } from 'react';
import MimiMediaAttachmentModule, { MimiCapturedMedia } from './MimiMediaAttachmentModule';
import MimiVoiceBreathModule from './MimiVoiceBreathModule';
import MimiVulnerableCareModule, { SignLanguageCard } from './MimiVulnerableCareModule';

export type MimiToolTab = 'none' | 'vulnerable' | 'voice' | 'camera' | 'teach';

interface Props {
  vulnerableMode: boolean;
  onToggleVulnerableMode: () => void;
  onSpeakLastReply: () => void;
  onSendSignAction: (card: SignLanguageCard) => void;
  speakerLoudEnabled: boolean;
  onToggleSpeakerLoud: () => void;
  onSpokenTranscript: (transcript: string, breathHint: string) => void;
  onAttachMedia: (media: MimiCapturedMedia) => void;
  memoryCount: number;
  teachTopic: string;
  teachAnswer: string;
  onChangeTeachTopic: (v: string) => void;
  onChangeTeachAnswer: (v: string) => void;
  onSubmitTeach: (e: React.FormEvent) => void;
}

export default function MimiDrawerPanelsModule({
  vulnerableMode,
  onToggleVulnerableMode,
  onSpeakLastReply,
  onSendSignAction,
  speakerLoudEnabled,
  onToggleSpeakerLoud,
  onSpokenTranscript,
  onAttachMedia,
  memoryCount,
  teachTopic,
  teachAnswer,
  onChangeTeachTopic,
  onChangeTeachAnswer,
  onSubmitTeach,
}: Props) {
  const [activeTab, setActiveTab] = useState<MimiToolTab>('none');

  const toggleTab = (tab: MimiToolTab) => {
    setActiveTab((prev) => (prev === tab ? 'none' : tab));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => toggleTab('vulnerable')}
          className={`px-3.5 py-2 rounded-full text-xs font-bold transition ${
            activeTab === 'vulnerable' || vulnerableMode
              ? 'bg-[#06C755] text-white'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
          }`}
        >
          กลุ่มเปราะบาง • ลำโพง • ภาษามือ
        </button>

        <button
          type="button"
          onClick={() => toggleTab('voice')}
          className={`px-3.5 py-2 rounded-full text-xs font-bold transition ${
            activeTab === 'voice'
              ? 'bg-[#06C755] text-white'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
          }`}
        >
          เสียง • หายใจ • ลำโพง
        </button>

        <button
          type="button"
          onClick={() => toggleTab('camera')}
          className={`px-3.5 py-2 rounded-full text-xs font-bold transition ${
            activeTab === 'camera'
              ? 'bg-[#06C755] text-white'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
          }`}
        >
          กล้องดูหน้า • แนบรูป/ไฟล์
        </button>

        <button
          type="button"
          onClick={() => toggleTab('teach')}
          className={`px-3.5 py-2 rounded-full text-xs font-bold transition ${
            activeTab === 'teach'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
          }`}
        >
          สอนมีมี่จำ ({memoryCount})
        </button>

        {activeTab !== 'none' && (
          <button
            type="button"
            onClick={() => setActiveTab('none')}
            className="ml-auto px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
          >
            พับเก็บ
          </button>
        )}
      </div>

      {activeTab === 'vulnerable' && (
        <MimiVulnerableCareModule
          vulnerableMode={vulnerableMode}
          onToggleVulnerableMode={onToggleVulnerableMode}
          onSpeakLastReply={onSpeakLastReply}
          onSendSignAction={(card) => {
            onSendSignAction(card);
            setActiveTab('none');
          }}
        />
      )}

      {activeTab === 'voice' && (
        <MimiVoiceBreathModule
          speakerLoudEnabled={speakerLoudEnabled}
          onToggleSpeakerLoud={onToggleSpeakerLoud}
          onSpokenTranscript={(spoken, breathHint) => {
            onSpokenTranscript(spoken, breathHint);
            setActiveTab('none');
          }}
        />
      )}

      {activeTab === 'camera' && (
        <MimiMediaAttachmentModule
          onAttachMedia={(media) => {
            onAttachMedia(media);
            setActiveTab('none');
          }}
        />
      )}

      {activeTab === 'teach' && (
        <form
          onSubmit={onSubmitTeach}
          className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
        >
          <div className="text-xs font-extrabold text-slate-800">
            สอนเรื่องใหม่ให้มีมี่จำในเครื่อง ({memoryCount} เรื่อง)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={teachTopic}
              onChange={(e) => onChangeTeachTopic(e.target.value)}
              placeholder="หัวข้อหรืออาการที่ต้องการให้จำ..."
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs text-[#111111] outline-none focus:border-[#06C755]"
            />
            <input
              type="text"
              value={teachAnswer}
              onChange={(e) => onChangeTeachAnswer(e.target.value)}
              placeholder="คำตอบหรือวิธีดูแลที่อยากให้มีมี่ใช้..."
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs text-[#111111] outline-none focus:border-[#06C755]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
          >
            บันทึกเข้าคลังในเครื่อง
          </button>
        </form>
      )}
    </div>
  );
}
