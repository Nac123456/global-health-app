'use client';
import React, { useState } from 'react';

interface KnowledgeItem {
  id: number;
  topic_keywords: string;
  question_pattern: string;
  learned_answer: string;
  source_provider: string;
  language_code?: string;
  country_region?: string;
  usage_count: number;
}

export default function GlobalAiClassroom() {
  const [open, setOpen] = useState(false);
  const [showList, setShowList] = useState(false);
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [lang, setLang] = useState('th');
  const [region, setRegion] = useState('GLOBAL');
  const [keywords, setKeywords] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const loadKnowledgeList = async () => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/ai/knowledge');
      const data = await res.json();
      if (res.ok && data.items) setItems(data.items);
    } catch {}
    finally { setLoadingList(false); }
  };

  const handleSeedKnowledge = async () => {
    setSeeding(true);
    setMsg('');
    try {
      const res = await fetch('/api/ai/seed', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.ok) {
        setMsg(`⚡ เติมชุดความรู้ทางการแพทย์สากล ${data.addedCount} เรื่องเข้าสมอง G-LIFE AI เรียบร้อยแล้วค่ะ!`);
        setShowList(true);
        loadKnowledgeList();
      } else {
        setMsg(`❌ ${data.error || 'เติมความรู้ไม่สำเร็จ'}`);
      }
    } catch {
      setMsg('❌ ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleList = () => {
    const next = !showList;
    setShowList(next);
    if (next) loadKnowledgeList();
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/ai/knowledge/${id}`, { method: 'DELETE' });
      if (res.ok) setItems((prev) => prev.filter((item) => item.id !== id));
    } catch {}
  };

  const handleTeach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    setSaving(true);
    setMsg('');
    try {
      const res = await fetch('/api/ai/teach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicKeywords: keywords,
          questionPattern: question,
          learnedAnswer: answer,
          languageCode: lang,
          countryRegion: region,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setMsg('✅ สอนสมอง G-LIFE AI เรียบร้อยแล้วค่ะ! ข้อมูลนี้พร้อมใช้งานทั่วโลกทันที');
        setKeywords(''); setQuestion(''); setAnswer('');
        if (showList) loadKnowledgeList();
      } else {
        setMsg(`❌ ${data.error || 'เกิดข้อผิดพลาด'}`);
      }
    } catch { setMsg('❌ เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'); }
    finally { setSaving(false); }
  };

  return (
    <div className="pt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-bold shadow"
        >
          🎓 {open ? 'ปิดห้องเรียนสอนสมอง G-LIFE AI' : 'เปิดห้องเรียนสอนสมอง G-LIFE AI ระดับโลก'}
        </button>

        <button
          type="button"
          onClick={handleToggleList}
          className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-indigo-500/40 text-indigo-200 text-xs font-bold"
        >
          📚 {showList ? 'ซ่อนคลังความรู้ที่จำไว้' : 'ดูคลังความรู้ทั้งหมดในสมอง G-LIFE AI'}
        </button>

        <button
          type="button"
          onClick={handleSeedKnowledge}
          disabled={seeding}
          className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow disabled:opacity-50"
        >
          {seeding ? 'กำลังเติมความรู้...' : '⚡ เติมความรู้ทางการแพทย์สากล (1 คลิก)'}
        </button>
      </div>

      {msg && <div className="text-xs text-emerald-300 font-semibold">{msg}</div>}

      {open && (
        <form onSubmit={handleTeach} className="p-4 rounded-xl bg-slate-950 border border-indigo-500/40 space-y-3">
          <div className="text-sm font-bold text-indigo-300">🎓 ห้องเรียนสอนสมอง G-LIFE AI (ป้อนความรู้ให้ AI จำและตอบเองทั่วโลก)</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select value={lang} onChange={(e) => setLang(e.target.value)} className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
              <option value="th">🇹🇭 ภาษาไทย (TH)</option>
              <option value="en">🌐 ภาษาอังกฤษ (EN)</option>
              <option value="lo">🇱🇦 ภาษาลาว (LO)</option>
              <option value="ja">🇯🇵 ภาษาญี่ปุ่น (JA)</option>
              <option value="zh">🇨🇳 ภาษาจีน (ZH)</option>
            </select>
            <input type="text" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="ประเทศ/พื้นที่ (เช่น GLOBAL, SISAKET)" className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100" />
            <input type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="คำค้นหา (เช่น ความดันสูง, ฉุกเฉิน)" className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100" />
          </div>
          <input type="text" required value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="คำถามหรืออาการที่คนไข้มักถาม..." className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100" />
          <textarea required rows={3} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="คำตอบมาตรฐานที่ต้องการให้ G-LIFE AI จำไว้ตอบ..." className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100" />
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
            {saving ? 'กำลังบันทึก...' : '💾 บันทึกความรู้เข้าสมอง G-LIFE AI'}
          </button>
        </form>
      )}

      {showList && (
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 max-h-72 overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-300">📚 รายการความรู้ที่สมอง G-LIFE AI จดจำไว้ ({items.length} รายการล่าสุด)</span>
            <button type="button" onClick={loadKnowledgeList} className="text-[11px] text-slate-400 hover:text-white">🔄 รีเฟรช</button>
          </div>
          {loadingList ? (
            <p className="text-xs text-slate-400">กำลังโหลดคลังสมอง...</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-slate-400">ยังไม่มีข้อมูลในคลังความรู้ ลองกดปุ่มเติมความรู้สีส้มด้านบนได้เลยค่ะ</p>
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <div key={item.id} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-emerald-300">
                      [{item.language_code?.toUpperCase() || 'TH'} • {item.country_region || 'GLOBAL'}] ถาม: {item.question_pattern}
                    </div>
                    <div className="text-xs text-slate-300">ตอบ: {item.learned_answer}</div>
                    <div className="text-[10px] text-slate-500">แหล่งที่มา: {item.source_provider} • ถูกเรียกใช้ {item.usage_count} ครั้ง</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="px-2 py-1 rounded bg-rose-950/70 hover:bg-rose-800 text-rose-300 text-[10px] shrink-0"
                  >
                    ลบ
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
