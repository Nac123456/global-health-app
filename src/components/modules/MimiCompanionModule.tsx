'use client';
import React, { useState, useEffect, useRef } from 'react';
import GlifeModuleTemplate, { TemplateNavTab } from '@/components/core/GlifeModuleTemplate';
import { GlifeSessionUser } from './AuthProfileModule';
import { getAllSixLocationSources } from '@/lib/glife-geo-router';

interface ChatMsg { id: string; sender: 'user' | 'mimi'; text: string; imagePreview?: string; time: string; }
interface Props { user: GlifeSessionUser; tabs?: TemplateNavTab[]; onEditProfile: () => void; onLogout: () => void; }

export default function MimiCompanionModule({ user, tabs, onEditProfile, onLogout }: Props) {
  const [role, setRole] = useState(user.relationRole || 'friend');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [vulnOpen, setVulnOpen] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [signAssist, setSignAssist] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [iotOpen, setIotOpen] = useState(false);
  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [pulseRate, setPulseRate] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const storageKey = `glife_mimi_chat_${user.id}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) { setMessages(parsed); return; }
      }
    } catch {}
    setMessages([{ id: 'w1', sender: 'mimi', text: `สวัสดีค่ะ ${user.displayName}! 💖 วันนี้สุขภาพเป็นยังไงบ้างคะ พิมพ์คุย กดไมค์พูด หรือเปิดกล้องส่องหน้าให้มีมี่ดูอาการได้เลยนะคะ`, time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) }]);
  }, [user.id, user.displayName, storageKey]);

  useEffect(() => {
    if (messages.length > 0) {
      try { localStorage.setItem(storageKey, JSON.stringify(messages.slice(-25).map((m) => ({ ...m, imagePreview: undefined })))); } catch {}
    }
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, storageKey]);
  const startLiveCamera = async () => {
    try {
      setCameraOpen(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch { setCameraOpen(false); fileInputRef.current?.click(); }
  };

  const stopLiveCamera = () => {
    if (streamRef.current) { streamRef.current.getTracks().forEach((t) => t.stop()); streamRef.current = null; }
    setCameraOpen(false);
  };

  const captureFromLiveCamera = () => {
    if (!videoRef.current) return;
    const c = document.createElement('canvas');
    c.width = videoRef.current.videoWidth || 480;
    c.height = videoRef.current.videoHeight || 480;
    const ctx = c.getContext('2d');
    if (ctx) { ctx.drawImage(videoRef.current, 0, 0, c.width, c.height); setImageBase64(c.toDataURL('image/jpeg', 0.8)); }
    stopLiveCamera();
  };

  const handleSpeakReplay = (msgId: string, text: string) => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    if (speakingId === msgId) { setSpeakingId(null); return; }
    setSpeakingId(msgId);

    const clean = text.replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();
    const audio = new Audio(`/api/tts?lang=th&text=${encodeURIComponent(clean)}`);
    audioRef.current = audio;
    audio.onended = () => setSpeakingId(null);
    audio.onerror = () => {
      try {
        const u = new SpeechSynthesisUtterance(clean); u.lang = 'th-TH'; u.onend = () => setSpeakingId(null);
        window.speechSynthesis.speak(u);
      } catch { setSpeakingId(null); }
    };
    audio.play().catch(() => setSpeakingId(null));
  };

  const handleVoiceInput = (target?: 'chat' | 'bp') => {
    const SR = (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any }).SpeechRecognition || (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SR) { alert('กรุณาเปิดใน Chrome หรือ Safari เพื่อใช้ไมโครโฟนค่ะ'); return; }
    const rec = new SR(); rec.lang = 'th-TH'; setListening(true);
    rec.onresult = (e: any) => {
      const t = String(e.results?.[0]?.[0]?.transcript || '').trim();
      if (!t) return;
      if (target === 'bp') {
        const nums = t.match(/\d+/g);
        if (nums && nums.length >= 2) { setBpSys(nums[0]); setBpDia(nums[1]); if (nums[2]) setPulseRate(nums[2]); }
        else setInput((p) => `${p} ความดัน ${t}`.trim());
      } else setInput((p) => `${p} ${t}`.trim());
    };
    rec.onend = () => setListening(false); rec.onerror = () => setListening(false); rec.start();
  };

  const handleSelectImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    const r = new FileReader(); r.onload = () => { if (typeof r.result === 'string') setImageBase64(r.result); }; r.readAsDataURL(f);
  };

  const handleSend = async (customText?: string, iotPayload?: string) => {
    const txt = (customText ?? input).trim();
    if ((!txt && !imageBase64 && !iotPayload) || sending) return;
    const img = imageBase64;
    setMessages((p) => [...p, { id: `u-${Date.now()}`, sender: 'user', text: txt || (iotPayload ? `📊 ค่าสุขภาพ: ${iotPayload}` : '📷 ส่งภาพให้มีมี่ดูอาการ'), imagePreview: img || undefined, time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) }]);
    if (!customText) setInput(''); setImageBase64(null); setSending(true);
    try {
      const geo = await getAllSixLocationSources().catch(() => ({ allSources: [] }));
      const res = await fetch('/api/modules/mimi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id, message: txt, imageBase64: img, iotReading: iotPayload, relationRole: role, geoSources: geo.allSources }) });
      const data = await res.json();
      setMessages((p) => [...p, { id: `m-${Date.now()}`, sender: 'mimi', text: data.reply || 'มีมี่รับข้อมูลเรียบร้อยแล้วนะคะ 💖', time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) }]);
    } catch {
      setMessages((p) => [...p, { id: `e-${Date.now()}`, sender: 'mimi', text: 'สัญญาณสะดุดเล็กน้อยค่ะ ลองส่งอีกครั้งนะคะ 💖', time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) }]);
    } finally { setSending(false); }
  };
  const txtCls = largeText ? 'text-base sm:text-lg leading-relaxed' : 'text-sm leading-relaxed';
  return (
    <GlifeModuleTemplate icon="👩‍⚕️" title={`มีมี่ • ดูแลคุณ${user.displayName}`} subtitle="AI คู่ใจ • กล้องดูอาการ • เสียง • IoT" tabs={tabs}
      headerRight={
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setVulnOpen(!vulnOpen)} className={`px-2.5 py-1.5 rounded-full text-xs font-bold border ${vulnOpen || largeText || highContrast ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-amber-300 border-amber-500/40'}`}>♿ ดูแลพิเศษ</button>
          <button type="button" onClick={onEditProfile} className="px-2 py-1.5 rounded-full bg-slate-900 text-xs text-slate-300">✏️</button>
          <button type="button" onClick={onLogout} className="px-2 py-1.5 rounded-full bg-rose-950/80 text-xs text-rose-300">ออก</button>
        </div>
      }
    >
      <div className="space-y-3">
        {vulnOpen && (
          <div className="p-3 rounded-2xl bg-amber-950/40 border border-amber-500/40 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setLargeText(!largeText)} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${largeText ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-200'}`}>🔍 ตัวอักษรใหญ่</button>
              <button type="button" onClick={() => setHighContrast(!highContrast)} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${highContrast ? 'bg-yellow-400 text-black' : 'bg-slate-900 text-slate-200'}`}>🌓 คอนทราสต์สูง</button>
              <button type="button" onClick={() => setSignAssist(!signAssist)} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${signAssist ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-200'}`}>🤟 สื่อสารด่วน</button>
            </div>
            {signAssist && (
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {['🤕 ปวดหัว / เวียนหัว', '💓 ใจสั่น / แน่นหน้าอก', '🤒 มีไข้ / หนาวสั่น', '🆘 ขอความช่วยเหลือด่วน'].map((q) => (
                  <button key={q} type="button" onClick={() => handleSend(q)} className="py-2 px-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-left text-white">{q}</button>
                ))}
              </div>
            )}
          </div>
        )}

        {cameraOpen && (
          <div className="p-3 rounded-2xl bg-slate-950 border border-emerald-500/50 space-y-2 text-center">
            <video ref={videoRef} autoPlay playsInline className="w-full max-h-56 rounded-xl bg-black object-cover mx-auto" />
            <div className="flex justify-center gap-2">
              <button type="button" onClick={captureFromLiveCamera} className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold">📸 กดถ่ายภาพนี้</button>
              <button type="button" onClick={stopLiveCamera} className="px-4 py-2 rounded-full bg-slate-800 text-slate-300 text-xs font-bold">ปิดกล้อง</button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-400">สถานะมีมี่:</span>
          <select value={role} onChange={(e) => setRole(e.target.value)} className="px-3 py-1 rounded-full bg-slate-950 border border-pink-500/40 text-xs text-pink-200 font-semibold">
            <option value="friend">🤝 เพื่อนซี้คู่ใจ</option><option value="sibling">👧 น้องสาวที่ห่วงใย</option><option value="lover">💕 คนรักที่แสนดี</option><option value="parent">🏡 ครอบครัว</option>
          </select>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-3 h-[330px] overflow-y-auto">
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 shadow ${m.sender === 'user' ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-br-sm' : highContrast ? 'bg-zinc-900 border border-yellow-400 text-yellow-200 rounded-bl-sm' : 'bg-slate-800/95 border border-slate-700/80 text-slate-100 rounded-bl-sm'}`}>
                {m.imagePreview && <img src={m.imagePreview} alt="ภาพอาการ" className="max-h-40 rounded-xl mb-2 object-cover" />}
                <div className={`whitespace-pre-wrap ${txtCls}`}>{m.text}</div>
                <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] opacity-80">
                  <span>{m.time}</span>
                  {m.sender === 'mimi' && (
                    <button type="button" onClick={() => handleSpeakReplay(m.id, m.text)} className={`px-2 py-0.5 rounded-full font-bold ${speakingId === m.id ? 'bg-pink-600 text-white animate-pulse' : 'bg-slate-900 text-pink-300'}`}>
                      {speakingId === m.id ? '⏹️ หยุด' : '🔊 ฟังซ้ำ'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {sending && <div className="text-xs text-pink-300 animate-pulse">มีมี่กำลังวิเคราะห์และพิมพ์ตอบ...</div>}
          <div ref={bottomRef} />
        </div>

        {iotOpen && (
          <div className="p-3 rounded-2xl bg-slate-950 border border-cyan-500/40 space-y-2">
            <div className="text-xs font-bold text-cyan-300">⌚ เครื่องวัดความดัน & อุปกรณ์ IoT</div>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" value={bpSys} onChange={(e) => setBpSys(e.target.value)} placeholder="ตัวบน (120)" className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white" />
              <input type="number" value={bpDia} onChange={(e) => setBpDia(e.target.value)} placeholder="ตัวล่าง (80)" className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white" />
              <input type="number" value={pulseRate} onChange={(e) => setPulseRate(e.target.value)} placeholder="ชีพจร (75)" className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => handleVoiceInput('bp')} className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-bold text-amber-300">🎤 พูดค่าความดัน</button>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-bold text-emerald-300">📷 ถ่ายหน้าจอเครื่อง</button>
              <button type="button" onClick={() => { if (!bpSys && !bpDia) return; const r = `ความดัน ${bpSys || '-'}/${bpDia || '-'} ชีพจร ${pulseRate || '-'}`; handleSend(`ช่วยวิเคราะห์ค่าความดันนี้ให้หน่อยค่ะ: ${r}`, r); setBpSys(''); setBpDia(''); setPulseRate(''); setIotOpen(false); }} className="flex-1 py-1.5 rounded-xl bg-cyan-600 text-slate-950 text-xs font-bold">ส่งให้มีมี่</button>
            </div>
          </div>
        )}

        {imageBase64 && (
          <div className="flex items-center justify-between p-2 rounded-xl bg-slate-950 border border-emerald-500/40">
            <div className="flex items-center gap-2"><img src={imageBase64} alt="Preview" className="w-10 h-10 rounded-lg object-cover" /><span className="text-xs text-emerald-300">พร้อมวิเคราะห์ภาพ</span></div>
            <button type="button" onClick={() => setImageBase64(null)} className="text-xs text-rose-400 px-2">✕ ลบ</button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleSelectImage} className="hidden" />
          <button type="button" onClick={startLiveCamera} className="px-3 py-1.5 rounded-full bg-emerald-950/80 border border-emerald-500/50 text-xs text-emerald-300 font-bold">📸 กล้องส่องหน้าดูอาการ</button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="px-3 py-1.5 rounded-full bg-slate-950 border border-slate-700 text-xs text-slate-300 font-semibold">🖼️ เลือกรูป/เครื่องวัด</button>
          <button type="button" onClick={() => setIotOpen(!iotOpen)} className={`px-3 py-1.5 rounded-full border text-xs font-semibold ${iotOpen ? 'bg-cyan-600 text-slate-950 border-cyan-400' : 'bg-slate-950 text-cyan-300 border-slate-700'}`}>⌚ IoT / ความดัน</button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex items-center gap-1.5">
          <button type="button" onClick={() => handleVoiceInput('chat')} className={`p-3 rounded-xl border text-base shrink-0 ${listening ? 'bg-rose-600 text-white border-rose-400 animate-pulse' : 'bg-slate-950 text-amber-300 border-slate-700'}`}>🎤</button>
          <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder={listening ? 'กำลังฟังเสียงพูด...' : 'พิมพ์คุย หรือกดไมค์พูดได้เลยค่ะ...'} className="flex-1 px-3.5 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:border-pink-500 focus:outline-none" />
          <button type="submit" disabled={sending || (!input.trim() && !imageBase64)} className="px-4 py-3 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 text-white text-sm font-bold shadow disabled:opacity-50 shrink-0">ส่ง</button>
        </form>
      </div>
    </GlifeModuleTemplate>
  );
}