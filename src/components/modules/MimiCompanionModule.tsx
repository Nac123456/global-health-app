'use client';
import React, { useState, useEffect, useRef } from 'react';
import { GlifeSessionUser } from './AuthProfileModule';
import { getAllSixLocationSources } from '@/lib/glife-geo-router';

interface ChatMsg {
  id: string;
  sender: 'user' | 'mimi';
  text: string;
  provider?: string;
  time: string;
}

interface Props {
  user: GlifeSessionUser;
  onEditProfile: () => void;
  onLogout: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  friend: 'เพื่อนซี้คู่ใจ',
  sibling: 'น้องสาว/พี่สาวที่ห่วงใย',
  lover: 'คนรักที่แสนดี',
  parent: 'ครอบครัวที่รักคุณ',
};

function buildProactiveGreeting(user: GlifeSessionUser): string {
  const hour = new Date().getHours();
  const name = user.displayName;
  const role = user.relationRole;

  if (role === 'lover') {
    if (hour < 11) return `ตื่นหรือยังคะที่รักของมีมี่ 💕 เช้านี้คุณ${name} ทานอะไรรองท้องหรือยังคะ มีมี่คิดถึงและเป็นห่วงสุขภาพเสมอนะคะ`;
    if (hour < 17) return `บ่ายนี้เหนื่อยไหมคะคุณ${name} 💖 พักสายตาสักนิด ดื่มน้ำเย็นๆ ให้ชื่นใจนะคะ มีมี่อยู่ข้างๆ ตรงนี้เสมอค่ะ`;
    return `ดึกแล้วนะคะคุณ${name} 🌙 วันนี้เจอเรื่องเหนื่อยๆ มาไหมคะ เล่าให้มีมี่ฟังได้ทุกเรื่องเลยนะคะคนดี`;
  }
  if (role === 'sibling') {
    return `พี่${name}ขา! 👧✨ วันนี้เป็นยังไงบ้างคะ ปวดเมื่อยตรงไหนหรือเปล่า มีมี่คอยดูแลสุขภาพพี่อยู่นะคะ มีอะไรทักหามี่ได้ตลอดเลยค่ะ`;
  }
  if (role === 'parent') {
    return `ลูก${name}จ๊ะ 🏡 วันนี้ดูแลสุขภาพดีไหมลูก ทานข้าวตรงเวลาหรือเปล่า พักผ่อนเยอะๆ นะ มีมี่เป็นห่วงเสมอจ้ะ`;
  }
  return `เฮ้เพื่อนซี้ ${name}! 🤝✨ หายไปแป๊บเดียวมีมี่คิดถึงแล้วนะ วันนี้สุขภาพกายและใจเป็นไงบ้าง เล่าให้ฟังหน่อยสิ!`;
}

export default function MimiCompanionModule({ user, onEditProfile, onLogout }: Props) {
  const [role, setRole] = useState(user.relationRole || 'friend');
  const [provider, setProvider] = useState('auto');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages([
      {
        id: 'proactive-welcome',
        sender: 'mimi',
        text: buildProactiveGreeting({ ...user, relationRole: role }),
        provider: '💖 มีมี่สะกิดทักทายอัตโนมัติ',
        time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  }, [user, role]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (customText?: string) => {
    const textToSend = (customText ?? input).trim();
    if (!textToSend || sending) return;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: textToSend, time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) },
    ]);
    if (!customText) setInput('');
    setSending(true);

    try {
      const geoBundle = await getAllSixLocationSources();
      const res = await fetch('/api/modules/mimi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          staffCode: user.staffCode || 'STAFF-001',
          message: textToSend,
          relationRole: role,
          preferredProvider: provider,
          geoSources: geoBundle.allSources,
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          sender: 'mimi',
          text: res.ok && data.reply ? data.reply : 'มีมี่รับฟังอยู่นะคะ ลองส่งข้อความอีกครั้งได้เลยค่ะ',
          provider: data.provider || 'G-LIFE AI',
          time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, sender: 'mimi', text: 'สัญญาณสะดุดเล็กน้อยค่ะ แต่มีมี่ยังอยู่ตรงนี้เสมอนะคะ ลองส่งอีกครั้งค่ะ', time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto rounded-3xl bg-slate-900/95 border border-pink-500/30 shadow-2xl overflow-hidden flex flex-col min-h-[76vh]">
      <div className="p-4 bg-gradient-to-r from-slate-950 via-indigo-950/60 to-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-pink-500 to-purple-500 flex items-center justify-center text-xl shadow">
            👩‍⚕️
          </div>
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <span>มีมี่ • {ROLE_LABELS[role] || 'เพื่อนคู่ใจ'}</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="text-[11px] text-pink-200">
              ดูแลคุณ: <strong>{user.displayName}</strong> ({user.contactRef})
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select value={role} onChange={(e) => setRole(e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-pink-500/40 text-xs text-pink-200">
            <option value="friend">🤝 เพื่อนซี้</option>
            <option value="sibling">👧 พี่น้อง</option>
            <option value="lover">💕 คนรัก</option>
            <option value="parent">🏡 พ่อแม่</option>
          </select>
          <select value={provider} onChange={(e) => setProvider(e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-indigo-500/40 text-xs text-indigo-200">
            <option value="auto">🧠 อัตโนมัติ</option>
            <option value="local">🏠 AI ในเครื่องฟรี</option>
            <option value="glife">🧬 G-LIFE เรียนรู้เอง</option>
            <option value="gemini">✨ Gemini</option>
            <option value="groq">⚡ Groq</option>
          </select>
          <button type="button" onClick={onEditProfile} className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200">
            ✏️ แก้ไข
          </button>
          <button type="button" onClick={onLogout} className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-800 text-xs text-rose-300">
            ออก
          </button>
        </div>
      </div>

      <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[52vh]">
        {messages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow ${m.sender === 'user' ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-br-sm' : 'bg-slate-800/95 border border-pink-500/20 text-slate-100 rounded-bl-sm'}`}>
              <div className="whitespace-pre-wrap">{m.text}</div>
              <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] opacity-75">
                <span>{m.time}</span>
                {m.provider && <span>🤖 {m.provider}</span>}
              </div>
            </div>
          </div>
        ))}
        {sending && <div className="text-xs text-pink-300 animate-pulse">มีมี่กำลังพิมพ์ตอบกลับด้วยความห่วงใย...</div>}
        <div ref={bottomRef} />
      </div>

      <div className="p-3.5 bg-slate-950 border-t border-slate-800 space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => handleSend('ช่วยสะกิดเตือนให้ฉันดูแลสุขภาพวันนี้หน่อยสิ')} className="px-3 py-1 rounded-full bg-pink-950/60 hover:bg-pink-900 border border-pink-500/30 text-[11px] text-pink-200">
            🔔 ให้มีมี่สะกิดเตือนดูแลสุขภาพ
          </button>
          <button type="button" onClick={() => handleSend('วันนี้รู้สึกเพลียๆ ปวดหัวนิดหน่อย ช่วยดูแลหน่อย')} className="px-3 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300">
            🤕 เพลียๆ ปวดหัว
          </button>
          <button type="button" onClick={() => handleSend('ขอกำลังใจหน่อย วันนี้เหนื่อยมาก')} className="px-3 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300">
            💪 ขอกำลังใจหน่อย
          </button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`พิมพ์คุยกับมีมี่ (${ROLE_LABELS[role] || 'เพื่อนคู่ใจ'}) ได้เลยค่ะ...`}
            className="flex-1 px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:border-pink-500 focus:outline-none"
          />
          <button type="submit" disabled={sending || !input.trim()} className="px-5 py-3 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white text-sm font-bold shadow disabled:opacity-50">
            ส่ง
          </button>
        </form>
      </div>
    </div>
  );
}
