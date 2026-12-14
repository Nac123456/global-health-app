'use client';
import React, { useState, useEffect, useRef } from 'react';
import GlifeModuleTemplate, { TemplateNavTab } from '@/components/core/GlifeModuleTemplate';
import { GlifeSessionUser } from './AuthProfileModule';
import { getAllSixLocationSources } from '@/lib/glife-geo-router';

interface ChatMsg { id: string; sender: 'user' | 'mimi'; text: string; imagePreview?: string; provider?: string; time: string; }
interface Props { user: GlifeSessionUser; tabs?: TemplateNavTab[]; onEditProfile: () => void; onLogout: () => void; }

const DEPTS = ['อายุรกรรมทั่วไป', 'ผิวหนัง & อาการภายนอก', 'หัวใจ & ความดัน', 'ตา หู คอ จมูก', 'จิตเวช & การนอน'];
const QUICK = ['ปวดหัว / เวียนหัว', 'แน่นหน้าอก / ใจสั่น', 'มีไข้ / ไอ / เจ็บคอ', 'ขอคำแนะนำเชิงรุก'];
const nowHM = () => new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

export default function MimiCompanionModule({ user, tabs, onEditProfile, onLogout }: Props) {
  const frontInputRef = React.useRef<HTMLInputElement | null>(null);
  const backInputRef = React.useRef<HTMLInputElement | null>(null);
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const anyScope = globalThis as Record<string, unknown>;
    void anyScope;
    const fileList = Array.from(files);
    for (const file of fileList) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result) return;
        window.dispatchEvent(
          new CustomEvent('mimi:file-selected', {
            detail: { name: file.name, type: file.type, size: file.size, dataUrl: result },
          })
        );
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };
  const [role, setRole] = useState(user.relationRole || 'friend');
  const [dept, setDept] = useState(DEPTS[0]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [imgB64, setImgB64] = useState<string | null>(null);
  const [camOpen, setCamOpen] = useState(false);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [camNote, setCamNote] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [largeTxt, setLargeTxt] = useState(false);
  const [highCtr, setHighCtr] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [iotOpen, setIotOpen] = useState(false);
  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [pulse, setPulse] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const snapRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const key = `glife_mimi_v3_${user.id}`;

  useEffect(() => {
    try {
      const s = localStorage.getItem(key);
      if (s) { const p = JSON.parse(s); if (Array.isArray(p) && p.length) { setMessages(p); return; } }
    } catch {}
    setMessages([{ id: 'w1', sender: 'mimi', text: `สวัสดีค่ะคุณ ${user.displayName} มีมี่พร้อมซักอาการ วิเคราะห์ภาพ และดูแลสุขภาพให้แล้วนะคะ`, provider: 'มีมี่ AI', time: nowHM() }]);
  }, [key, user.displayName]);

  useEffect(() => {
    if (messages.length) {
      try { localStorage.setItem(key, JSON.stringify(messages.slice(-20).map((m) => ({ ...m, imagePreview: undefined })))); } catch {}
    }
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, key]);

  useEffect(() => {
    if (!camOpen) return;
    let active = true;
    (async () => {
      setCamNote(null);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      try {
        const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false });
        if (!active) { st.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = st;
        if (videoRef.current) { videoRef.current.srcObject = st; await videoRef.current.play().catch(() => {}); }
      } catch {
        if (active) setCamNote('เบราว์เซอร์ในแชต/WebView บล็อกกล้องสดค่ะ ให้กด "ถ่ายรูปมือถือ" / "เลือกรูป" หรือกดเมนูเปิดใน Chrome เพื่อใช้กล้องสดค่ะ');
      }
    })();
    return () => { active = false; streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; };
  }, [camOpen, facing]);

  const stopCam = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setCamOpen(false); setCamNote(null); };

  const snapPhoto = () => {
    if (!videoRef.current) return;
    const c = document.createElement('canvas');
    c.width = videoRef.current.videoWidth || 640; c.height = videoRef.current.videoHeight || 480;
    c.getContext('2d')?.drawImage(videoRef.current, 0, 0, c.width, c.height);
    setImgB64(c.toDataURL('image/jpeg', 0.85));
    stopCam();
  };

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    const r = new FileReader(); r.onload = () => { if (typeof r.result === 'string') setImgB64(r.result); }; r.readAsDataURL(f);
    e.target.value = '';
  };

  const stopAudio = () => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeakingId(null);
  };

  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const speakMsg = (id: string, txt: string) => {
    setVoiceStatus(null);
    if (speakingId === id) { stopAudio(); return; }
    stopAudio(); setSpeakingId(id);
    const clean = txt.replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();
    const fallbackTTS = () => {
      try {
        const u = new SpeechSynthesisUtterance(clean); u.lang = 'th-TH';
        const v = window.speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith('th'));
        if (v) u.voice = v;
        u.onend = () => setSpeakingId(null); u.onerror = () => { setSpeakingId(null); setVoiceStatus("อุปกรณ์/เบราว์เซอร์นี้ไม่รองรับเสียงอ่านภาษาไทย (ลองเปิดใน Chrome หรือเพิ่มเสียงภาษาไทยในเครื่อง)"); };
        window.speechSynthesis.speak(u);
      } catch { setSpeakingId(null); }
    };
    const a = new Audio(`/api/tts?lang=th&text=${encodeURIComponent(clean.slice(0, 400))}`);
    audioRef.current = a;
    a.onended = () => setSpeakingId(null);
    a.onerror = () => { audioRef.current = null; fallbackTTS(); };
    a.play().catch(() => { audioRef.current = null; fallbackTTS(); });
  };

    const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showThreadDrawer, setShowThreadDrawer] = useState(false);
  const [activeThreadTitle, setActiveThreadTitle] = useState('มีมี่ • พี่ก้องมาแล้ว');
  const pinnedThreads = [
    'มีมี่ • พี่ก้องมาแล้ว',
    'โดเรมีพี่มาแล้ว',
    'สรุปสถานะโครงการ G-LIFE ล่าสุด',
    'ดูแลสุขภาพประจำวัน',
  ];

    const speakMimiText = (textToSpeak: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(textToSpeak);
      utter.lang = 'th-TH';
      utter.rate = 1.0;
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  const stopMimiSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {}
  };

    const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [ratedMsgMap, setRatedMsgMap] = useState<Record<string, 'up' | 'down'>>({});

  const copyMessageText = async (msgId: string, textToCopy: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textToCopy);
        setCopiedMsgId(msgId);
        setTimeout(() => setCopiedMsgId((prev) => (prev === msgId ? null : prev)), 1500);
      }
    } catch {}
  };

  const shareMessageText = async (msgId: string, textToShare: string) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'มีมี่ • G-LIFE',
          text: textToShare,
        });
        return;
      }
    } catch {}
    await copyMessageText(msgId, textToShare);
  };

  const rateMessageReply = (msgId: string, vote: 'up' | 'down') => {
    setRatedMsgMap((prev) => ({ ...prev, [msgId]: vote }));
  };

    const renderMimiMessageActions = (msgId: string, replyText: string, retryPrompt?: string) => (
    <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs text-slate-300">
      <button
        type="button"
        onClick={() => rateMessageReply(msgId, 'up')}
        title="ถูกใจคำตอบนี้"
        className={`px-2 py-1 rounded-lg border ${ratedMsgMap[msgId] === 'up' ? 'bg-emerald-900/70 border-emerald-400/50 text-emerald-200' : 'bg-white/5 border-white/10 hover:bg-white/10'}`}
      >
        👍
      </button>
      <button
        type="button"
        onClick={() => rateMessageReply(msgId, 'down')}
        title="ปรับปรุงคำตอบนี้"
        className={`px-2 py-1 rounded-lg border ${ratedMsgMap[msgId] === 'down' ? 'bg-rose-900/70 border-rose-400/50 text-rose-200' : 'bg-white/5 border-white/10 hover:bg-white/10'}`}
      >
        👎
      </button>
      {retryPrompt ? (
        <button
          type="button"
          onClick={() => handleSend(retryPrompt)}
          title="ตอบใหม่อีกครั้ง"
          className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10"
        >
          🔄
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => shareMessageText(msgId, replyText)}
        title="แชร์ข้อความ"
        className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10"
      >
        🔗 แชร์
      </button>
      <button
        type="button"
        onClick={() => copyMessageText(msgId, replyText)}
        title="คัดลอกข้อความ"
        className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10"
      >
        {copiedMsgId === msgId ? '✅ คัดลอกแล้ว' : '📋 คัดลอก'}
      </button>
      <button
        type="button"
        onClick={() => speakMimiText(replyText)}
        title="ฟังเสียงมีมี่"
        className="px-2 py-1 rounded-lg bg-indigo-950/80 border border-indigo-400/30 text-indigo-200 hover:bg-indigo-900/80"
      >
        🔊 ลำโพง
      </button>
      <button
        type="button"
        onClick={stopMimiSpeech}
        title="หยุดเสียง"
        className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10"
      >
        ⏹️
      </button>
    </div>
  );

  const handleSend = async (customText?: string, iotPayload?: string) => {
    const txt = (customText ?? input).trim();
    const img = imgB64;
    if ((!txt && !img && !iotPayload) || sending) return;
    const uMsg: ChatMsg = { id: `u-${Date.now()}`, sender: 'user', text: txt || (iotPayload ? `ค่า IoT: ${iotPayload}` : 'ส่งรูปให้มีมี่วิเคราะห์อาการ'), imagePreview: img || undefined, time: nowHM() };
    const hist = [...messages, uMsg].slice(-6).map((m) => ({ sender: m.sender, text: m.text }));
    setMessages((p) => [...p, uMsg]);
    if (!customText) setInput(''); setImgB64(null); setSending(true);
    try {
      const geo = await getAllSixLocationSources().catch(() => ({ allSources: [] }));
      const res = await fetch('/api/modules/mimi', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, message: txt, imageBase64: img, iotReading: iotPayload, department: dept, relationRole: role, history: hist, geoSources: geo.allSources }),
      });
      const d = await res.json().catch(() => ({}));
      setMessages((p) => [...p, { id: `m-${Date.now()}`, sender: 'mimi', text: d.reply || 'มีมี่รับข้อมูลแล้วค่ะ ขอซักอาการเพิ่มหน่อยนะคะว่าเริ่มเป็นเมื่อไหร่และรุนแรงแค่ไหนคะ', provider: d.provider || 'มีมี่ AI', time: nowHM() }]);
    } catch {
      setMessages((p) => [...p, { id: `e-${Date.now()}`, sender: 'mimi', text: 'สัญญาณขัดข้องชั่วคราวค่ะ ขอซักอาการเบื้องต้นก่อนว่าเริ่มเป็นเมื่อไหร่และมีอาการฉุกเฉินไหมคะ', provider: 'โหมดสำรอง', time: nowHM() }]);
    } finally { setSending(false); }
  };

  return (
    <GlifeModuleTemplate title="มีมี่ผู้ช่วยดูแลสุขภาพ" subtitle={`${dept} • ${role}`} tabs={tabs}>
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 p-2 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setRole(role === 'friend' ? 'lover' : 'friend')} className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-pink-300 whitespace-nowrap shrink-0">{role === 'friend' ? 'เพื่อนคู่คิด' : 'ห่วงใยพิเศษ'}</button>
            <button type="button" onClick={() => setMenuOpen((v) => !v)} className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-cyan-300 whitespace-nowrap shrink-0">{menuOpen ? 'ปิดเมนู' : 'แผนก / อาการ'}</button>
          </div>
          <div className="flex gap-1">
            <button type="button" onClick={() => setLargeTxt((v) => !v)} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${largeTxt ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 text-slate-300'}`}>ตัวใหญ่</button>
            <button type="button" onClick={() => setHighCtr((v) => !v)} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${highCtr ? 'bg-yellow-400 text-slate-950' : 'bg-slate-950 text-slate-300'}`}>คมชัด</button>
          </div>
        </div>

        {menuOpen && (
          <div className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
            <select value={dept} onChange={(e) => setDept(e.target.value)} className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
              {DEPTS.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
            <div className="flex flex-wrap gap-1.5">
              {QUICK.map((q) => <button key={q} type="button" onClick={() => { handleSend(q); setMenuOpen(false); }} className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">{q}</button>)}
            </div>
          </div>
        )}

        {camOpen && (
          <div className="p-3 rounded-2xl bg-slate-950 border border-emerald-500/50 space-y-2 text-center">
            <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-56 rounded-xl bg-black object-cover mx-auto" />
            {camNote && <div className="text-xs text-amber-300">{camNote}</div>}
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={snapPhoto} className="px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold">ถ่ายภาพนี้</button>
              <button type="button" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} className="px-3 py-1.5 rounded-full bg-indigo-950 text-indigo-200 text-xs font-bold">สลับกล้อง</button>
              <button type="button" onClick={() => snapRef.current?.click()} className="px-3 py-1.5 rounded-full bg-cyan-950 text-cyan-200 text-xs font-bold">ถ่ายรูปมือถือ</button>
          <input ref={frontInputRef} type="file" accept="image/*" capture="user" className="hidden" onChange={handleFileChange} />
          <input ref={backInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileChange} />
              <button type="button" onClick={stopCam} className="px-3 py-1.5 rounded-full bg-slate-800 text-slate-300 text-xs font-bold">ปิดกล้อง</button>
            </div>
          </div>
        )}

        {iotOpen && (
          <div className="p-2.5 rounded-2xl bg-slate-950 border border-cyan-500/40 space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <input type="number" value={bpSys} onChange={(e) => setBpSys(e.target.value)} placeholder="SYS" className="px-2 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white" />
              <input type="number" value={bpDia} onChange={(e) => setBpDia(e.target.value)} placeholder="DIA" className="px-2 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white" />
              <input type="number" value={pulse} onChange={(e) => setPulse(e.target.value)} placeholder="ชีพจร" className="px-2 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white" />
            </div>
            <button type="button" onClick={() => { if (!bpSys && !bpDia && !pulse) return; const r = `ความดัน ${bpSys || '-'}/${bpDia || '-'} ชีพจร ${pulse || '-'}`; handleSend(`วิเคราะห์ค่านี้และซักอาการให้หน่อยค่ะ: ${r}`, r); setBpSys(''); setBpDia(''); setPulse(''); setIotOpen(false); }} className="w-full py-1.5 rounded-xl bg-cyan-600 text-slate-950 text-xs font-bold">ส่งค่าให้มีมี่วิเคราะห์</button>
          </div>
        )}

        <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2.5 h-[330px] overflow-y-auto">
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 ${m.sender === 'user' ? 'bg-indigo-600 text-white rounded-br-sm' : highCtr ? 'bg-zinc-900 border border-yellow-400 text-yellow-200 rounded-bl-sm' : 'bg-slate-800 text-slate-100 rounded-bl-sm'}`}>
                {m.imagePreview && <img src={m.imagePreview} alt="รูปอาการ" className="mb-2 max-h-44 rounded-xl object-cover" />}
                <div className={`${largeTxt ? 'text-base' : 'text-sm'} whitespace-pre-line leading-relaxed`}>{m.text}</div>
                <div className="mt-1 flex items-center justify-between gap-2 text-[11px] opacity-80">
                  <span>{m.time}{m.sender === 'mimi' && m.provider ? ` • ${m.provider}` : ''}</span>
                  {m.sender === 'mimi' && (
                    <button type="button" onClick={() => speakMsg(m.id, m.text)} className={`px-2 py-0.5 rounded-full font-bold ${speakingId === m.id ? 'bg-pink-600 text-white' : 'bg-slate-900 text-pink-300'}`}>
                      {speakingId === m.id ? 'หยุด' : 'ฟังซ้ำ'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {sending && <div className="text-xs text-pink-200 animate-pulse">มีมี่กำลังวิเคราะห์และเตรียมคำถามซักอาการค่ะ...</div>}
          {voiceStatus && <div className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-600/40 rounded-xl px-2.5 py-1.5">{voiceStatus}</div>}{voiceStatus && <div className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-600/40 rounded-xl px-2.5 py-1.5">{voiceStatus}</div>}<div ref={endRef} />
        </div>

        {imgB64 && (
          <div className="p-2 rounded-2xl bg-emerald-950/60 border border-emerald-500/50 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <img src={imgB64} alt="ตัวอย่าง" className="w-11 h-11 rounded-xl object-cover" />
              <span className="text-xs font-bold text-emerald-300">พร้อมวิเคราะห์ภาพ</span>
            </div>
            <div className="flex gap-1.5">
              <button type="button" disabled={sending} onClick={() => handleSend(input.trim() || 'ช่วยวิเคราะห์รูปภาพนี้และซักอาการให้หน่อยค่ะ')} className="px-2.5 py-1 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold">วิเคราะห์เลย</button>
              <button type="button" onClick={() => setImgB64(null)} className="px-2.5 py-1 rounded-xl bg-slate-900 text-rose-300 text-xs font-bold">ลบ</button>
            </div>
          </div>
        )}

        <input ref={snapRef} type="file" accept="image/*" capture={facing} onChange={onPickFile} className="hidden" />
        <input ref={fileRef} type="file" accept="image/*" onChange={onPickFile} className="hidden" />

        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => { setFacing('user'); setCamOpen(true); }} className="px-3 py-1.5 rounded-full bg-emerald-950/80 border border-emerald-500/50 text-xs text-emerald-300 font-bold">กล้องส่องหน้า/ดูอาการ</button>
          <button type="button" onClick={() => snapRef.current?.click()} className="px-3 py-1.5 rounded-full bg-slate-950 border border-emerald-700/60 text-xs text-emerald-200 font-semibold">ถ่ายรูปมือถือ</button>
          <button type="button" onClick={() => fileRef.current?.click()} className="px-3 py-1.5 rounded-full bg-slate-950 border border-slate-700 text-xs text-slate-300 font-semibold">เลือกรูป/เครื่องวัด</button>
          <button type="button" onClick={() => setIotOpen((v) => !v)} className={`px-3 py-1.5 rounded-full border text-xs font-semibold ${iotOpen ? 'bg-cyan-600 text-slate-950 border-cyan-400' : 'bg-slate-950 text-cyan-300 border-slate-700'}`}>IoT / ความดัน</button>
          <button type="button" onClick={() => handleSend('🎙️ ช่วยฟังเสียงไอและวิเคราะห์จังหวะลมหายใจให้หน่อยค่ะ ตอนนี้มีหายใจหอบหรือเจ็บหน้าอกไหมคะ')} className="px-3 py-1.5 rounded-full bg-purple-950/80 border border-purple-500/40 text-xs text-purple-200 font-semibold">🎙️ เสียงไอ/ลมหายใจ</button>
          <button type="button" onClick={() => handleSend('💧 เช็กการดื่มน้ำและกินยาประจำวันหน่อยค่ะ วันนี้ดื่มน้ำครบหรือยังคะ')} className="px-3 py-1.5 rounded-full bg-teal-950/80 border border-teal-500/40 text-xs text-teal-200 font-semibold">💧 น้ำดื่ม/กินยา</button>
          <button type="button" onClick={() => handleSend('👴 ขอคำแนะนำดูแลผู้สูงอายุวันนี้หน่อยค่ะ ทั้งเรื่องเดินทรงตัว ความดัน และการพักผ่อน')} className="px-3 py-1.5 rounded-full bg-amber-950/80 border border-amber-500/40 text-xs text-amber-200 font-semibold">👴 ดูแลผู้สูงอายุ</button>
          <button type="button" onClick={() => handleSend('👶 ขอคำแนะนำดูแลเด็กเล็กวันนี้หน่อยค่ะ เรื่องไข้ การกิน การนอน และอาการผิดปกติ')} className="px-3 py-1.5 rounded-full bg-pink-950/80 border border-pink-500/40 text-xs text-pink-200 font-semibold">👶 ดูแลเด็กเล็ก</button>
          <button type="button" onClick={() => handleSend('🧠 ช่วยเช็กความจำ อารมณ์ และความเครียดของวันนี้ให้หน่อยค่ะ')} className="px-3 py-1.5 rounded-full bg-indigo-950/80 border border-indigo-500/40 text-xs text-indigo-200 font-semibold">🧠 ความจำ/อารมณ์</button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex gap-2">
          <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder="พิมพ์อาการหรือคำถามให้มีมี่ดูแล..." className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:border-pink-500 focus:outline-none" />
          <button type="submit" disabled={sending || (!input.trim() && !imgB64)} className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 text-white text-sm font-bold disabled:opacity-50">{sending ? '...' : 'ส่ง'}</button>
        </form>
      </div>
    </GlifeModuleTemplate>
  );
}
