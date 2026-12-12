'use client';
import React, { useState, useEffect, useCallback } from 'react';

interface AiLessonItem {
  id: number;
  staffId: string | null;
  languageCode: string;
  countryRegion: string;
  topicKeywords: string;
  questionPattern: string;
  standardAnswer: string;
  isVerified: boolean;
  createdAt: string;
}

interface Props {
  defaultStaffCode?: string;
  onClose?: () => void;
}

export default function AiClassroomModule({ defaultStaffCode = 'STAFF-001', onClose }: Props) {
  const [staffCode, setStaffCode] = useState(defaultStaffCode);
  const [languageCode, setLanguageCode] = useState('th');
  const [countryRegion, setCountryRegion] = useState('TH');
  const [topicKeywords, setTopicKeywords] = useState('');
  const [questionPattern, setQuestionPattern] = useState('');
  const [standardAnswer, setStandardAnswer] = useState('');
  const [lessons, setLessons] = useState<AiLessonItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadLessons = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/modules/classroom');
      const data = await res.json();
      if (res.ok && data.ok && Array.isArray(data.lessons)) {
        setLessons(data.lessons);
      }
    } catch {
      // เงียบไว้หากยังไม่มีข้อมูลเริ่มต้น
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLessons();
  }, [loadLessons]);

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');

    try {
      const res = await fetch('/api/modules/classroom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffCode,
          languageCode,
          countryRegion,
          topicKeywords,
          questionPattern,
          standardAnswer,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setStatusMsg(data.message || 'บันทึกบทเรียนสำเร็จแล้วค่ะ');
        setTopicKeywords('');
        setQuestionPattern('');
        setStandardAnswer('');
        await loadLessons();
      } else {
        setErrorMsg(data.error || 'บันทึกบทเรียนไม่สำเร็จ');
      }
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto rounded-3xl bg-slate-900/95 border border-indigo-500/30 p-6 sm:p-7 shadow-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white">ห้องเรียนสอนสมอง G-LIFE AI ระดับโลก</h2>
          <p className="text-xs text-slate-300 mt-1">
            แยกตาราง glife_module_ai_lessons • ผูก staff_id ผู้สอน • เข้ารหัสคำตอบก่อนบันทึกลงฐานข้อมูล
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
          >
            ปิดห้องเรียน
          </button>
        )}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSaveLesson} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">รหัสพนักงานผู้สอน (staff_code)</label>
            <input
              type="text"
              value={staffCode}
              onChange={(e) => setStaffCode(e.target.value)}
              placeholder="STAFF-001"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">ภาษา (language_code)</label>
            <select
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="th">ไทย (th)</option>
              <option value="lo">ลาว (lo)</option>
              <option value="en">อังกฤษ (en)</option>
              <option value="ja">ญี่ปุ่น (ja)</option>
              <option value="zh">จีน (zh)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">ประเทศ / ภูมิภาค</label>
            <input
              type="text"
              value={countryRegion}
              onChange={(e) => setCountryRegion(e.target.value)}
              placeholder="TH, LA, GLOBAL..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-slate-300 mb-1">คีย์เวิร์ดหัวข้อความรู้ *</label>
          <input
            type="text"
            required
            value={topicKeywords}
            onChange={(e) => setTopicKeywords(e.target.value)}
            placeholder="เช่น ความดันโลหิตสูง, เบาหวาน, วิธีปฐมพยาบาลเบื้องต้น"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-300 mb-1">รูปแบบคำถามที่พบบ่อย *</label>
          <input
            type="text"
            required
            value={questionPattern}
            onChange={(e) => setQuestionPattern(e.target.value)}
            placeholder="เช่น เวียนหัวหน้ามืดตอนลุกขึ้นยืนควรทำอย่างไร"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-300 mb-1">คำตอบมาตรฐาน (เข้ารหัสก่อนลงฐานข้อมูล) *</label>
          <textarea
            rows={4}
            required
            value={standardAnswer}
            onChange={(e) => setStandardAnswer(e.target.value)}
            placeholder="พิมพ์คำแนะนำหรือคำตอบมาตรฐานที่ต้องการให้ AI ใช้ตอบ..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white text-sm font-bold shadow-lg disabled:opacity-50"
        >
          {saving ? 'กำลังเข้ารหัสและบันทึกบทเรียน...' : 'บันทึกบทเรียนเข้าสมอง G-LIFE AI'}
        </button>
      </form>

      <div className="border-t border-slate-800 pt-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-200">บทเรียนที่บันทึกไว้ล่าสุด ({lessons.length})</h3>
          <button
            type="button"
            onClick={loadLessons}
            className="text-xs text-indigo-300 hover:text-indigo-200 underline"
          >
            รีเฟรชรายการ
          </button>
        </div>

        {loading ? (
          <p className="text-xs text-slate-400">กำลังโหลดรายการบทเรียน...</p>
        ) : lessons.length === 0 ? (
          <p className="text-xs text-slate-400">ยังไม่มีบทเรียนในตาราง glife_module_ai_lessons ค่ะ</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {lessons.map((item) => (
              <div key={item.id} className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-indigo-300 font-semibold">
                  <span>[{item.languageCode.toUpperCase()} / {item.countryRegion}]</span>
                  <span>คีย์เวิร์ด: {item.topicKeywords}</span>
                </div>
                <p className="text-xs text-white font-medium">คำถาม: {item.questionPattern}</p>
                <p className="text-xs text-slate-300 whitespace-pre-line">คำตอบ: {item.standardAnswer}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
