'use client';
import React, { useState, useEffect, useRef } from 'react';
import GlifeModuleTemplate, { TemplateNavTab } from '@/components/core/GlifeModuleTemplate';
import { GlifeSessionUser } from './AuthProfileModule';
import { getAllSixLocationSources } from '@/lib/glife-geo-router';

interface ChatMsg {
  id: string;
  sender: 'user' | 'mimi';
  text: string;
  imagePreview?: string;
  time: string;
}

interface Props {
  user: GlifeSessionUser;
  tabs?: TemplateNavTab[];
  onEditProfile: () => void;
  onLogout: () => void;
}

export default function MimiCompanionModule({ user, tabs, onEditProfile, onLogout }: Props) {
  const [role, setRole] = useState(user.relationRole || 'friend');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [imageBase64, setImageBase64] = useState<string | null>(null);

  const [vulnOpen, setVulnOpen] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [signAssist, setSignAssist] = useState(false);

  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const [iotOpen, setIotOpen] = useState(false);
  const [iotStatus, setIotStatus] = useState('');
  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [pulseRate, setPulseRate] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const hour = new Date().getHours();
    const greet =
      role === 'lover'
        ? hour < 12
          ? `อรุณสวัสดิ์ค่ะที่รัก 💕 คุณ${user.displayName} ทานอะไรหรือยังคะ มีมี่เป็นห่วงสุขภาพเสมอนะคะ`
          : `คิดถึงคุณ${user.displayName} จังเลยค่ะ 💕 วันนี้เหนื่อยไหมคะ เล่าให้มีมี่ฟังได้ทุกเรื่องเลยนะคะ`
        : role === 'sibling'
        ? `พี่${user.displayName}ขา! 👧✨ วันนี้เป็นยังไงบ้างคะ ปวดเมื่อยหรือวัดความดันหรือยัง มีมี่คอยดูแลอยู่นะคะ`
        : `สวัสดีค่ะ ${user.displayName}! 💖 วันนี้สุขภาพกายและใจเป็นยังไงบ้างคะ พิมพ์คุย กดไมค์พูด หรือถ่ายรูปให้มีมี่ช่วยดูได้เลยนะคะ`;

    setMessages([
      {
        id: 'welcome-msg',
        sender: 'mimi',
        text: greet,
        time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  }, [user, role]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);
  const handleSpeakReplay = (msgId: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (speakingId === msgId) { setSpeakingId(null); return; }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'th-TH';
    utter.rate = 0.95;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msgId);
    window.speechSynthesis.speak(utter);
  };

  const handleVoiceInput = (targetField?: 'chat' | 'bp') => {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SpeechRec) { alert('กรุณาใช้ Chrome หรือ Safari เพื่อสั่งด้วยเสียงค่ะ'); return; }

    const rec = new SpeechRec();
    rec.lang = 'th-TH';
    rec.interimResults = false;
    setListening(true);

    rec.onresult = (event: any) => {
      const transcript = String(event.results?.[0]?.[0]?.transcript || '').trim();
      if (!transcript) return;
      if (targetField === 'bp') {
        const nums = transcript.match(/\d+/g);
        if (nums && nums.length >= 2) {
          setBpSys(nums[0]); setBpDia(nums[1]); if (nums[2]) setPulseRate(nums[2]);
        } else { setInput((prev) => `${prev} ความดัน ${transcript}`.trim()); }
      } else { setInput((prev) => `${prev} ${transcript}`.trim()); }
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  };

  const handleSelectImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === 'string') setImageBase64(reader.result); };
    reader.readAsDataURL(file);
  };

  const handleConnectBluetoothIoT = async () => {
    try {
      const navBle = navigator as unknown as { bluetooth?: { requestDevice: (opts: any) => Promise<any> } };
      if (!navBle.bluetooth) {
        setIotStatus('อุปกรณ์นี้ไม่รองรับ Bluetooth ผ่านเว็บ สามารถถ่ายรูปหน้าจอเครื่องรุ่นเก่าหรือพูด/กรอกตัวเลขด้านล่างแทนได้ทันทีค่ะ');
        return;
      }
      setIotStatus('กำลังค้นหาอุปกรณ์สุขภาพ IoT...');
      const device = await navBle.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: ['heart_rate', 'blood_pressure'] });
      setIotStatus(`✅ เชื่อมต่อ "${device.name || 'อุปกรณ์สุขภาพ IoT'}" สำเร็จแล้วค่ะ!`);
    } catch {
      setIotStatus('ยกเลิกการค้นหา Bluetooth หรือหากเป็นเครื่องรุ่นเก่า กดถ่ายรูปหน้าจอเครื่องส่งให้มีมี่อ่านค่าได้เลยค่ะ');
    }
  };

  const handleSend = async (customText?: string, iotPayload?: string) => {
    const textToSend = (customText ?? input).trim();
    if ((!textToSend && !imageBase64 && !iotPayload) || sending) return;

    const currentImg = imageBase64;
    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        sender: 'user',
        text: textToSend || (iotPayload ? `📊 ส่งค่าสุขภาพ: ${iotPayload}` : '📷 ส่งรูปภาพให้มีมี่วิเคราะห์'),
        imagePreview: currentImg || undefined,
        time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    if (!customText) setInput('');
    setImageBase64(null);
    setSending(true);

    try {
      const geoBundle = await getAllSixLocationSources().catch(() => ({ allSources: [] }));
      const res = await fetch('/api/modules/mimi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          staffCode: user.staffCode || 'STAFF-001',
          message: textToSend,
          imageBase64: currentImg,
          iotReading: iotPayload,
          relationRole: role,
          geoSources: geoBundle.allSources,
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          sender: 'mimi',
          text: res.ok && data.reply ? data.reply : 'มีมี่รับข้อมูลเรียบร้อยแล้วนะคะ ลองส่งอีกครั้งได้เลยค่ะ',
          time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, sender: 'mimi', text: 'สัญญาณอินเทอร์เน็ตสะดุดเล็กน้อยค่ะ แต่มีมี่ยังอยู่ตรงนี้เสมอนะคะ ลองส่งอีกครั้งค่ะ', time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) },
      ]);
    } finally { setSending(false); }
  };
  const textSizeClass = largeText ? 'text-base sm:text-lg leading-relaxed' : 'text-sm leading-relaxed';
  const containerTheme = highContrast ? 'bg-black text-yellow-200 border-yellow-400' : '';

  return (
    <GlifeModuleTemplate
      icon="👩‍⚕️"
      title={`มีมี่ • ดูแลคุณ${user.displayName}`}
      subtitle="AI คู่ใจ • วิเคราะห์ภาพ/เสียง • IoT & เครื่องมือแพทย์"
      tabs={tabs}
      headerRight={
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setVulnOpen(!vulnOpen)} className={`px-2.5 py-1.5 rounded-full text-xs font-bold border ${vulnOpen || largeText || highContrast ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-slate-900 text-amber-300 border-amber-500/40'}`}>
            ♿ ดูแลพิเศษ
          </button>
          <button type="button" onClick={onEditProfile} className="px-2.5 py-1.5 rounded-full bg-slate-900 text-xs text-slate-300">✏️</button>
          <button type="button" onClick={onLogout} className="px-2.5 py-1.5 rounded-full bg-rose-950/80 text-xs text-rose-300">ออก</button>
        </div>
      }
    >
      <div className={`space-y-3 ${containerTheme}`}>
        {vulnOpen && (
          <div className="p-3 rounded-2xl bg-amber-950/40 border border-amber-500/40 space-y-2">
            <div className="text-xs font-bold text-amber-200">♿ โหมดช่วยเหลือผู้สูงอายุและกลุ่มเปราะบาง</div>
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

        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-400">สถานะมีมี่:</span>
          <select value={role} onChange={(e) => setRole(e.target.value)} className="px-3 py-1 rounded-full bg-slate-950 border border-pink-500/40 text-xs text-pink-200 font-semibold">
            <option value="friend">🤝 เพื่อนซี้คู่ใจ</option>
            <option value="sibling">👧 น้องสาวที่ห่วงใย</option>
            <option value="lover">💕 คนรักที่แสนดี</option>
            <option value="parent">🏡 ครอบครัว</option>
          </select>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-3 h-[340px] overflow-y-auto">
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 shadow ${m.sender === 'user' ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-br-sm' : highContrast ? 'bg-zinc-900 border border-yellow-400 text-yellow-200 rounded-bl-sm' : 'bg-slate-800/95 border border-slate-700/80 text-slate-100 rounded-bl-sm'}`}>
                {m.imagePreview && <img src={m.imagePreview} alt="ภาพที่ส่งให้มีมี่" className="max-h-40 rounded-xl mb-2 object-cover" />}
                <div className={`whitespace-pre-wrap ${textSizeClass}`}>{m.text}</div>
                <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] opacity-80">
                  <span>{m.time}</span>
                  {m.sender === 'mimi' && (
                    <button type="button" onClick={() => handleSpeakReplay(m.id, m.text)} className={`px-2 py-0.5 rounded-full inline-flex items-center gap-1 font-bold ${speakingId === m.id ? 'bg-pink-600 text-white animate-pulse' : 'bg-slate-900/90 text-pink-300'}`}>
                      {speakingId === m.id ? '⏹️ หยุด' : '🔊 ฟังซ้ำ'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {sending && <div className="text-xs text-pink-300 animate-pulse">มีมี่กำลังดูข้อมูลและพิมพ์ตอบกลับ...</div>}
          <div ref={bottomRef} />
        </div>

        {iotOpen && (
          <div className="p-3 rounded-2xl bg-slate-950 border border-cyan-500/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-cyan-300">⌚ อุปกรณ์ IoT & เครื่องมือแพทย์รุ่นเก่า</span>
              <button type="button" onClick={handleConnectBluetoothIoT} className="px-2.5 py-1 rounded-lg bg-cyan-600 text-slate-950 text-[11px] font-bold">📡 เชื่อมต่อ Bluetooth</button>
            </div>
            {iotStatus && <div className="text-[11px] text-emerald-300">{iotStatus}</div>}
            <div className="grid grid-cols-3 gap-2">
              <input type="number" value={bpSys} onChange={(e) => setBpSys(e.target.value)} placeholder="ตัวบน (120)" className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white" />
              <input type="number" value={bpDia} onChange={(e) => setBpDia(e.target.value)} placeholder="ตัวล่าง (80)" className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white" />
              <input type="number" value={pulseRate} onChange={(e) => setPulseRate(e.target.value)} placeholder="ชีพจร (75)" className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => handleVoiceInput('bp')} className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-bold text-amber-300">🎤 พูดค่าความดัน</button>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-bold text-emerald-300">📷 ถ่ายรูปหน้าจอเครื่อง</button>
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

        <div className="flex items-center gap-2">
          <input ref={fileInputRef} type="file" accept="image/*" capture="environment" onChange={handleSelectImage} className="hidden" />
          <button type="button" onClick={() => fileInputRef.current?.click()} className="px-3 py-1.5 rounded-full bg-slate-950 border border-slate-700 text-xs text-emerald-300 font-semibold">📷 วิเคราะห์ภาพ/ใบหน้า</button>
          <button type="button" onClick={() => setIotOpen(!iotOpen)} className={`px-3 py-1.5 rounded-full border text-xs font-semibold ${iotOpen ? 'bg-cyan-600 text-slate-950 border-cyan-400' : 'bg-slate-950 text-cyan-300 border-slate-700'}`}>⌚ IoT / เครื่องวัดความดัน</button>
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