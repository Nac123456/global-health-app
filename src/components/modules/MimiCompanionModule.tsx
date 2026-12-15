'use client';
import React, { useState, useEffect, useRef } from 'react';
import GlifeModuleTemplate, { TemplateNavTab } from '@/components/core/GlifeModuleTemplate';
import { GlifeSessionUser } from './AuthProfileModule';
import { getAllSixLocationSources } from '@/lib/glife-geo-router';

type UiLang = 'th' | 'en';

interface ChatMsg {
  id: string;
  sender: 'user' | 'mimi';
  text: string;
  imagePreview?: string;
  provider?: string;
  time: string;
}

interface Props {
  user: GlifeSessionUser;
  tabs?: TemplateNavTab[];
  onEditProfile: () => void;
  onLogout: () => void;
}

const DEPTS = ['อายุรกรรมทั่วไป', 'ผิวหนัง & อาการภายนอก', 'หัวใจ & ความดัน', 'ตา หู คอ จมูก', 'จิตเวช & การนอน'];
const QUICK = ['ปวดหัว / เวียนหัว', 'แน่นหน้าอก / ใจสั่น', 'มีไข้ / ไอ / เจ็บคอ', 'ขอคำแนะนำเชิงรุก'];

const AWAY_REMINDER_TH =
  'พี่ก้องแวะไปทำธุระหรือดูหน้าอื่นอยู่ใช่ไหมคะ มีมี่รอพี่ก้องอยู่ที่แอปของเรานะคะ กลับมาคุยหรือเช็กสุขภาพกับมีมี่ต่อได้เลยน้า';
const AWAY_REMINDER_EN =
  "P'Kong, are you checking another tab or taking a quick break? Mimi is waiting for you right here on our app—come back and chat or check in anytime!";

function formatProviderBadge(rawProvider: string | undefined, lang: UiLang): string {
  if (lang === 'en') {
    const p = String(rawProvider || '').trim();
    if (!p || p === 'มีมี่') return 'MIMI';
    if (p === 'มีมี่ AI') return 'MIMI AI';
    if (p === 'มีมี่ • วิเคราะห์ต่อเนื่อง') return 'MIMI • Continuous Care';
    return p.replace(/มีมี่/g, 'MIMI');
  }
  const p = String(rawProvider || '').trim();
  return p || 'มีมี่';
}

function sanitizeDisplayName(rawName?: string): string {
  const cleaned = String(rawName || '')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '')
    .replace(/\b[0-9a-f]{16,}\b/gi, '')
    .replace(/^คุณ(?=พี่)/, '')
    .trim();
  if (!cleaned || cleaned === 'คุณ' || /^kong$/i.test(cleaned) || /^คุณพี่ก้อง$/i.test(cleaned)) {
    return 'พี่ก้อง';
  }
  return cleaned;
}

function formatDirectAddress(name: string): string {
  return sanitizeDisplayName(name);
}

function sanitizeMimiReply(rawText: string, displayName: string): string {
  const safeName = formatDirectAddress(displayName);
  return String(rawText || '')
    .replace(/คุณพี่ก้อง/g, 'พี่ก้อง')
    .replace(/คุณ[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, safeName)
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, safeName)
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const LANG_STORAGE_KEY = 'glife_mimi_user_lang_v1';

function mapLocaleToUiLang(rawLocale: string): UiLang | null {
  const norm = String(rawLocale || '').trim().toLowerCase();
  if (!norm) return null;
  if (norm === 'th' || norm.startsWith('th-') || norm.includes('ไทย') || norm.includes('thb')) {
    return 'th';
  }
  if (norm === 'en' || norm.startsWith('en-') || norm.includes('english') || norm.includes('usd')) {
    return 'en';
  }
  return 'en';
}

function getDeviceSystemLocale(): string {
  if (typeof navigator === 'undefined') return 'th-TH';
  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    return String(navigator.languages[0] || navigator.language || 'th-TH');
  }
  return String(navigator.language || 'th-TH');
}

function getSavedUserLanguage(): UiLang | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'th' || saved === 'en') return saved;
  } catch {}
  return null;
}

function saveUserLanguage(lang: UiLang): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {}
}

function detectPageLanguage(): UiLang {
  const saved = getSavedUserLanguage();
  if (saved) return saved;

  if (typeof document !== 'undefined') {
    const selects = Array.from(document.querySelectorAll('select'));
    for (const sel of selects) {
      const selectedOpt = sel.options[sel.selectedIndex];
      const activeText = `${sel.value || ''} ${selectedOpt?.value || ''} ${selectedOpt?.textContent || ''}`
        .trim()
        .toLowerCase();
      if (!activeText) continue;
      if (/\bth\b|ไทย|thb/.test(activeText)) return 'th';
      if (/^en\b|\ben-us\b|english\s*\(usd\)/i.test(activeText)) return 'en';
    }
  }

  const deviceLocale = getDeviceSystemLocale();
  const mappedDevice = mapLocaleToUiLang(deviceLocale);
  if (mappedDevice) return mappedDevice;

  if (typeof document !== 'undefined') {
    const htmlLang = (document.documentElement.lang || '').toLowerCase();
    if (htmlLang.startsWith('th')) return 'th';
    if (htmlLang.startsWith('en')) return 'en';
  }

  return 'th';
}
function formatTimeByLang(lang: UiLang): string {
  try {
    return new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  }
}

function extractRecentSymptomContext(msgs: ChatMsg[], currentText: string): string {
  const combined = [...msgs.slice(-8).map((m) => m.text), currentText].join(' ');

  const notes: string[] = [];
  if (/ปวดคอ|ต้นคอ|บ่า|ไหล่|ก้มหน้า|neck|shoulder/i.test(combined)) {
    notes.push('อาการหลักที่กล่าวถึง: ปวดคอ/ต้นคอ/บ่าไหล่');
  }
  if (/ปวดหัว|ปวดศีรษะ|เวียนหัว|มึน|headache|dizz/i.test(combined)) {
    notes.push('มีอาการปวดหัวหรือเวียนศีรษะ');
  }
  if (/แน่นหน้าอก|ใจสั่น|หายใจไม่ออก|หน้ามืด|หน้าเบี้ยว|ชัก|chest|breath/i.test(combined)) {
    notes.push('มีอาการต้องเฝ้าระวังฉุกเฉิน');
  }
  if (/กิน|อาหาร|ของทอด|ของมัน|หวาน|เค็ม|หิว|food|eat/i.test(combined)) {
    notes.push('ถามเรื่องอาหาร/การกินต่อเนื่องกับอาการ');
  }
  return notes.join(' | ');
}

function buildContextualFallbackReply(params: {
  who: string;
  txt: string;
  hasImage: boolean;
  symptomContext: string;
  lastMimiText: string;
  lang: UiLang;
}): string {
  const { who, txt, hasImage, symptomContext, lastMimiText, lang } = params;
  const isNeckPain = /ปวดคอ|ต้นคอ|neck|shoulder/i.test(`${symptomContext} ${lastMimiText} ${txt}`);
  const isFoodAsk =
    hasImage ||
    /อาหาร|กิน|ควรกิน|กินได้แค่ไหน|ของทอด|ของมัน|หวาน|เค็ม|food|eat/i.test(`${txt} ${symptomContext}`);

  if (lang === 'en') {
    if (hasImage && isFoodAsk) {
      const neckLine = isNeckPain
        ? `Since ${who} currently has neck discomfort, Mimi recommends avoiding heavily fried, greasy, overly sweet, or salty foods right now, as heavy high-fat meals can cause sluggishness and poor sitting posture that strain the neck and shoulders further. If you want a taste, take a small portion of just one item and sip plain water.`
        : `There are multiple foods shown in the image. For health and portion control, choose a modest portion of one item rather than having everything heavily at once, and drink enough water.`;
      return `${neckLine}\n\nCould ${who} share a bit more about whether the neck stiffness is at the back of the neck or radiating toward the shoulder/arm, and how long it has been going on?`;
    }
    if (isNeckPain) {
      return `For ${who}'s neck discomfort, try taking a break from looking down or staring at screens for long periods, move your neck gently and slowly, apply a warm compress to the neck and shoulders, and avoid heavy/greasy foods that may cause drowsiness or slouched posture.\n\nMay I ask a quick follow-up: do you have any numbness, pain radiating down the arm, or dizziness?`;
    }
    if (hasImage) {
      return `Mimi has received ${who}'s photo. ${symptomContext ? `Keeping current context in mind (${symptomContext}), ` : ''}where do you feel discomfort right now, when did it start, and are there any other symptoms?`;
    }
    return `Mimi is listening to ${who}. Could you share when this started, how intense it feels, and whether there are any other symptoms?`;
  }

  if (hasImage && isFoodAsk) {
    const neckLine = isNeckPain
      ? `เนื่องจาก${who}กำลังมีอาการปวดคออยู่ มีมี่แนะนำให้เลี่ยงอาหารที่ทอดชุ่มน้ำมัน ของมันจัด ของหวานจัด หรือของเค็มจัดในมื้อนี้ก่อนนะคะ เพราะของหนักและไขมันสูงอาจทำให้รู้สึกหนักท้อง ง่วงซึม และนั่งหรือเอนตัวผิดท่าได้ง่ายจนกล้ามเนื้อคอ บ่า ไหล่ตึงเพิ่มค่ะ ถ้าอยากกินจริง ๆ ให้แบ่งชิมแค่คำเล็ก ๆ หรือเพียงครึ่งชิ้นเล็ก ๆ เฉพาะอย่างเดียว ไม่กินทั้งชุดหรือหลายอย่างรวมกันในมื้อเดียว และดื่มน้ำเปล่าคู่กันนะคะ`
      : `ในรูปมีอาหารหลายอย่างรวมกัน หากต้องดูแลสุขภาพและควบคุมพลังงาน/ไขมัน/โซเดียม แนะนำให้เลือกกินเฉพาะส่วนที่พอเหมาะ แบ่งกินปริมาณน้อย ๆ และเลี่ยงการกินของทอดของมันปริมาณมากในมื้อเดียว พร้อมดื่มน้ำเปล่าให้เพียงพอนะคะ`;

    return `${neckLine}\n\nขอซักอาการ${who}ต่ออีกนิดนะคะ ตอนนี้ปวดคอตึงตรงกลางต้นคอหรือร้าวไปบ่าไหล่/แขน และเริ่มปวดมานานแค่ไหนแล้วคะ?`;
  }

  if (isNeckPain && /ทำไง|แก้ยังไง|กินอะไร|ช่วยยังไง|ต่อเนื่อง|ปวดคอ/.test(txt)) {
    return `สำหรับอาการปวดคอของ${who} ตอนนี้แนะนำให้พักการก้มหน้าหรือนั่งจ้องจอนาน ๆ ค่อย ๆ ขยับคอช้า ๆ ประคบอุ่นเบา ๆ แถวต้นคอและบ่าไหล่ และเลี่ยงอาหารของทอดของมันหรือของหนักที่ทำให้ง่วงซึม/นั่งผิดท่าค่ะ\n\nขอซักอาการเพิ่มหน่อยนะคะ ตอนนี้มีอาการชา ร้าวลงแขน หรือเวียนหัวร่วมด้วยไหมคะ?`;
  }

  if (hasImage) {
    return `มีมี่รับรูปของ${who}แล้วค่ะ ${symptomContext ? `โดยอ้างอิงจากบริบท (${symptomContext}) ` : ''}ขอซักอาการเพิ่มหน่อยนะคะว่าตอนนี้รู้สึกไม่สบายตรงไหน เริ่มเป็นเมื่อไหร่ และมีอาการอื่นร่วมด้วยไหมคะ?`;
  }

  return `มีมี่รับฟัง${who}อยู่นะคะ ขอซักอาการเพิ่มหน่อยนะคะว่าเริ่มเป็นเมื่อไหร่ รุนแรงแค่ไหน และมีอาการอื่นร่วมด้วยไหมคะ?`;
}

export default function MimiCompanionModule({ user, tabs }: Props) {
  const friendlyName = formatDirectAddress(user.displayName);
  const [uiLang, setUiLang] = useState<UiLang>(() => detectPageLanguage());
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
  const [toolsOpen, setToolsOpen] = useState(false);
  const [compactChat, setCompactChat] = useState(false);
  const [largeTxt, setLargeTxt] = useState(false);
  const [highCtr, setHighCtr] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [awayReminder, setAwayReminder] = useState<string | null>(null);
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
  const leftAtRef = useRef<number | null>(null);
  const key = `glife_mimi_v3_${user.id}`;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const syncLang = () => {
      const detected = detectPageLanguage();
      setUiLang((prev) => (prev === detected ? prev : detected));
    };
    syncLang();

    const observer = new MutationObserver(syncLang);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['lang'],
      subtree: true,
      childList: true,
      characterData: true,
    });
    document.addEventListener('change', syncLang, true);
    window.addEventListener('languagechange', syncLang);

    return () => {
      observer.disconnect();
      document.removeEventListener('change', syncLang, true);
      window.removeEventListener('languagechange', syncLang);
    };
  }, []);

  useEffect(() => {
    try {
      const s = localStorage.getItem(key);
      if (s) {
        const p = JSON.parse(s);
        if (Array.isArray(p) && p.length) {
          const normalized = (p as ChatMsg[]).map((m) =>
            m.sender === 'mimi' ? { ...m, text: sanitizeMimiReply(m.text, friendlyName) } : m
          );
          setMessages(normalized);
          return;
        }
      }
    } catch {}
    setMessages([
      {
        id: 'w1',
        sender: 'mimi',
        text:
          uiLang === 'en'
            ? `Hello ${friendlyName}! Mimi is ready to check symptoms, analyze photos, and care for your health.`
            : `สวัสดีค่ะ${friendlyName} มีมี่พร้อมซักอาการ วิเคราะห์ภาพ และดูแลสุขภาพให้แล้วนะคะ`,
        provider: uiLang === 'en' ? 'Mimi AI' : 'มีมี่ AI',
        time: formatTimeByLang(uiLang),
      },
    ]);
  }, [key, friendlyName, uiLang]);

  useEffect(() => {
    if (messages.length) {
      try {
        localStorage.setItem(
          key,
          JSON.stringify(messages.slice(-20).map((m) => ({ ...m, imagePreview: undefined })))
        );
      } catch {}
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
        const st = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing },
          audio: false,
        });
        if (!active) {
          st.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = st;
        if (videoRef.current) {
          videoRef.current.srcObject = st;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        if (active) {
          setCamNote(
            uiLang === 'en'
              ? 'Live camera is blocked in this browser/WebView. Use "Mobile Camera" / "Choose Photo" or open in Chrome.'
              : 'เบราว์เซอร์ในแชต/WebView บล็อกกล้องสดค่ะ ให้กด "ถ่ายรูปมือถือ" / "เลือกรูป" หรือเปิดใน Chrome เพื่อใช้กล้องสดค่ะ'
          );
        }
      }
    })();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [camOpen, facing, uiLang]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const triggerCareReminder = (awaySeconds: number) => {
      const activeLang = detectPageLanguage();
      const baseMsg = activeLang === 'en' ? AWAY_REMINDER_EN : AWAY_REMINDER_TH;
      const msg =
        awaySeconds >= 10 && activeLang === 'th'
          ? `${baseMsg} (${awaySeconds} วินาทีแล้วนะคะ)`
          : awaySeconds >= 10 && activeLang === 'en'
          ? `${baseMsg} (${awaySeconds}s away)`
          : baseMsg;

      setAwayReminder(msg);

      try {
        if ('Notification' in window) {
          const sendPush = () => {
            new Notification(activeLang === 'en' ? 'Mimi • G-LIFE App' : 'มีมี่ • กลับมาที่แอปของเรานะคะ', {
              body: msg,
            });
          };
          if (Notification.permission === 'granted') {
            sendPush();
          } else if (Notification.permission === 'default') {
            Notification.requestPermission().then((perm) => {
              if (perm === 'granted') sendPush();
            }).catch(() => {});
          }
        }
      } catch {}
    };

    const onVisChange = () => {
      if (document.hidden) {
        leftAtRef.current = Date.now();
      } else {
        const elapsed = leftAtRef.current ? Math.round((Date.now() - leftAtRef.current) / 1000) : 0;
        leftAtRef.current = null;
        if (elapsed > 0) {
          triggerCareReminder(elapsed);
        }
      }
    };

    const onBlur = () => {
      if (!leftAtRef.current) leftAtRef.current = Date.now();
    };

    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const stopCam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamOpen(false);
    setCamNote(null);
  };

  const snapPhoto = () => {
    if (!videoRef.current) return;
    const c = document.createElement('canvas');
    c.width = videoRef.current.videoWidth || 640;
    c.height = videoRef.current.videoHeight || 480;
    c.getContext('2d')?.drawImage(videoRef.current, 0, 0, c.width, c.height);
    setImgB64(c.toDataURL('image/jpeg', 0.85));
    stopCam();
  };

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      if (typeof r.result === 'string') setImgB64(r.result);
    };
    r.readAsDataURL(f);
    e.target.value = '';
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setIsPlayingAudio(false);
  };

  const speakMsg = (id: string, txt: string) => {
    const activeLang = detectPageLanguage();
    setVoiceStatus(null);
    if (speakingId === id && isPlayingAudio) {
      stopAudio();
      return;
    }
    stopAudio();
    setSpeakingId(id);
    setIsPlayingAudio(true);
    const clean = sanitizeMimiReply(txt, friendlyName).replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();
    const fallbackTTS = () => {
      try {
        const u = new SpeechSynthesisUtterance(clean);
        u.lang = activeLang === 'en' ? 'en-US' : 'th-TH';
        const prefix = activeLang === 'en' ? 'en' : 'th';
        const v = window.speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(prefix));
        if (v) u.voice = v;
        u.onend = () => {
          setSpeakingId(null);
          setIsPlayingAudio(false);
        };
        u.onerror = () => {
          setSpeakingId(null);
          setIsPlayingAudio(false);
          setVoiceStatus(
            activeLang === 'en'
              ? 'Voice synthesis is unavailable on this browser/device.'
              : 'อุปกรณ์/เบราว์เซอร์นี้ไม่รองรับเสียงอ่านภาษาไทย (ลองเปิดใน Chrome หรือเพิ่มเสียงภาษาไทยในเครื่อง)'
          );
        };
        window.speechSynthesis.speak(u);
      } catch {
        setSpeakingId(null);
        setIsPlayingAudio(false);
      }
    };
    const a = new Audio(`/api/tts?lang=${activeLang}&text=${encodeURIComponent(clean.slice(0, 400))}`);
    audioRef.current = a;
    a.onended = () => {
      setSpeakingId(null);
      setIsPlayingAudio(false);
    };
    a.onerror = () => {
      audioRef.current = null;
      fallbackTTS();
    };
    a.play().catch(() => {
      audioRef.current = null;
      fallbackTTS();
    });
  };

  const handleTopPlayToggle = () => {
    if (isPlayingAudio) {
      stopAudio();
      return;
    }
    const targetText =
      awayReminder ||
      [...messages]
        .reverse()
        .find((m) => m.sender === 'mimi' && m.text.trim())?.text ||
      '';
    if (!targetText) {
      setVoiceStatus(uiLang === 'en' ? 'No Mimi message to read aloud yet.' : 'ยังไม่มีข้อความของมีมี่ให้อ่านออกเสียงค่ะ');
      return;
    }
    speakMsg('top-audio', targetText);
  };

  const handleSend = async (customText?: string, iotPayload?: string) => {
    const txt = (customText ?? input).trim();
    const img = imgB64;
    if ((!txt && !img && !iotPayload) || sending) return;
    setAwayReminder(null);

    const activeLang = detectPageLanguage();
    setUiLang(activeLang);
    const timeNow = formatTimeByLang(activeLang);

    const effectiveText =
      txt ||
      (img
        ? activeLang === 'en'
          ? 'Please analyze this photo in continuity with my symptoms, advise whether/how much to eat if food is shown, and ask follow-up symptom questions.'
          : 'ช่วยวิเคราะห์รูปภาพนี้ให้ต่อเนื่องกับอาการด้วยค่ะ ว่าควรกินไหมหรือกินได้แค่ไหน และช่วยซักอาการเพิ่มให้หน่อยค่ะ'
        : iotPayload
        ? activeLang === 'en'
          ? `IoT reading: ${iotPayload}`
          : `ค่า IoT: ${iotPayload}`
        : '');

    const uMsg: ChatMsg = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text:
        txt ||
        (iotPayload
          ? activeLang === 'en'
            ? `IoT reading: ${iotPayload}`
            : `ค่า IoT: ${iotPayload}`
          : activeLang === 'en'
          ? 'Sent photo for Mimi to analyze and follow up on symptoms'
          : 'ส่งรูปให้มีมี่วิเคราะห์และซักอาการต่อเนื่อง'),
      imagePreview: img || undefined,
      time: timeNow,
    };

    const hist = [...messages, uMsg].slice(-8).map((m) => ({ sender: m.sender, text: m.text }));
    const symptomContext = extractRecentSymptomContext(messages, effectiveText);
    const lastMimiText = [...messages].reverse().find((m) => m.sender === 'mimi')?.text || '';

    setMessages((p) => [...p, uMsg]);
    if (!customText) setInput('');
    setImgB64(null);
    setSending(true);

    try {
      const geo = await getAllSixLocationSources().catch(() => ({ allSources: [] }));
      const res = await fetch('/api/modules/mimi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          userName: friendlyName,
          language: activeLang,
          locale: activeLang === 'en' ? 'en-US' : 'th-TH',
          deviceLocale: getDeviceSystemLocale(),
          savedUserLang: getSavedUserLanguage(),
          message: effectiveText,
          imageBase64: img,
          iotReading: iotPayload,
          healthContext: symptomContext,
          department: dept,
          relationRole: role,
          history: hist,
          geoSources: geo.allSources,
        }),
      });
      const d = await res.json().catch(() => ({}));
      const rawReply = String(d.reply || '').trim();
      const isGenericGreetingFallback =
        !rawReply ||
        /วันนี้อารมณ์ดีไหมคะ|มีเรื่องดีๆ อะไรจะเล่าให้มีมี่ฟังไหมคะ/i.test(rawReply);

      const finalText = isGenericGreetingFallback
        ? buildContextualFallbackReply({
            who: friendlyName,
            txt: effectiveText,
            hasImage: Boolean(img),
            symptomContext,
            lastMimiText,
            lang: activeLang,
          })
        : sanitizeMimiReply(rawReply, friendlyName);

      setMessages((p) => [
        ...p,
        {
          id: `m-${Date.now()}`,
          sender: 'mimi',
          text: sanitizeMimiReply(finalText, friendlyName),
          provider: isGenericGreetingFallback
            ? activeLang === 'en'
              ? 'Mimi • Continuous Care'
              : 'มีมี่ • วิเคราะห์ต่อเนื่อง'
            : d.provider || (activeLang === 'en' ? 'Mimi AI' : 'มีมี่ AI'),
          time: timeNow,
        },
      ]);
    } catch {
      const fallbackText = buildContextualFallbackReply({
        who: friendlyName,
        txt: effectiveText,
        hasImage: Boolean(img),
        symptomContext,
        lastMimiText,
        lang: activeLang,
      });
      setMessages((p) => [
        ...p,
        {
          id: `e-${Date.now()}`,
          sender: 'mimi',
          text: sanitizeMimiReply(fallbackText, friendlyName),
          provider: activeLang === 'en' ? 'Continuous Care Mode' : 'โหมดดูแลต่อเนื่อง',
          time: timeNow,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <GlifeModuleTemplate title="มีมี่ผู้ช่วยดูแลสุขภาพ" subtitle={`${dept} • ${role}`} tabs={tabs}>
      <div className="space-y-3 rounded-3xl bg-white p-3 sm:p-4 text-slate-800 border border-slate-200/90 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-200/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRole(role === 'friend' ? 'lover' : 'friend')}
              className="px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition whitespace-nowrap shrink-0"
            >
              {role === 'friend' ? 'เพื่อนคู่คิด' : 'ห่วงใยพิเศษ'}
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition whitespace-nowrap shrink-0"
            >
              {menuOpen ? '− ปิดแผนก' : 'แผนก / อาการ'}
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTopPlayToggle}
              title={isPlayingAudio ? 'หยุดเสียง' : 'เล่นเสียง'}
              aria-label={isPlayingAudio ? 'หยุดเสียง' : 'เล่นเสียง'}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                isPlayingAudio
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {isPlayingAudio ? '⏹ หยุด' : '▶ Play'}
            </button>
            <button
              type="button"
              onClick={() => setCompactChat((v) => !v)}
              title={compactChat ? 'ขยายกรอบแชต' : 'ย่อกรอบแชต'}
              aria-label={compactChat ? 'ขยายกรอบแชต' : 'ย่อกรอบแชต'}
              className="w-8 h-8 rounded-full bg-white border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-100 flex items-center justify-center transition whitespace-nowrap shrink-0"
            >
              {compactChat ? '+' : '−'}
            </button>
            <button
              type="button"
              onClick={() => setLargeTxt((v) => !v)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                largeTxt
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              ตัวใหญ่
            </button>
            <button
              type="button"
              onClick={() => setHighCtr((v) => !v)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                highCtr
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              คมชัด
            </button>
          </div>
        </div>

        {awayReminder && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
            <div className="flex-1 min-w-[200px] leading-relaxed">
              <span className="font-bold">
                {uiLang === 'en' ? 'Self-care reminder: ' : 'แจ้งเตือนดูแลตัวเอง: '}
              </span>
              {awayReminder}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const langNow = detectPageLanguage();
                  const testMsg = langNow === 'en' ? AWAY_REMINDER_EN : AWAY_REMINDER_TH;
                  setAwayReminder(testMsg);
                  try {
                    if ('Notification' in window) {
                      const fire = () => {
                        new Notification(langNow === 'en' ? 'Mimi • G-LIFE App' : 'มีมี่ • กลับมาที่แอปของเรานะคะ', {
                          body: testMsg,
                        });
                      };
                      if (Notification.permission === 'granted') fire();
                      else Notification.requestPermission().then((p) => { if (p === 'granted') fire(); }).catch(() => {});
                    }
                  } catch {}
                }}
                className="px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 font-semibold text-amber-950 hover:bg-amber-200"
              >
                {uiLang === 'en' ? 'Test Popup' : 'ทดสอบเด้งเตือน'}
              </button>
              <button
                type="button"
                onClick={() => speakMsg('away-reminder', awayReminder)}
                className="px-2.5 py-1 rounded-full bg-white border border-amber-300 font-semibold text-amber-900 hover:bg-amber-100"
              >
                ฟังเสียง
              </button>
              <button
                type="button"
                onClick={() => setAwayReminder(null)}
                aria-label="ปิดการแจ้งเตือน"
                className="px-2.5 py-1 rounded-full bg-amber-900 text-white font-semibold hover:bg-amber-800"
              >
                รับทราบ
              </button>
            </div>
          </div>
        )}

        {menuOpen && (
          <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">เลือกแผนกและอาการด่วน</span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="ยุบแผงแผนกและอาการ"
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold flex items-center justify-center"
              >
                −
              </button>
            </div>
            <select
              value={dept}
              onChange={(e) => setDept(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800"
            >
              {DEPTS.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap gap-1.5">
              {QUICK.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    handleSend(q);
                    setMenuOpen(false);
                  }}
                  className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 transition"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {camOpen && (
          <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-2 text-center">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">กล้องดูอาการ</span>
              <button
                type="button"
                onClick={stopCam}
                aria-label="ยุบกล้อง"
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold flex items-center justify-center"
              >
                −
              </button>
            </div>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full max-h-56 rounded-xl bg-slate-900 object-cover mx-auto"
            />
            {camNote && <div className="text-xs text-amber-700">{camNote}</div>}
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={snapPhoto}
                className="px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold"
              >
                ถ่ายภาพนี้
              </button>
              <button
                type="button"
                onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
                className="px-3.5 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold"
              >
                สลับกล้อง
              </button>
              <button
                type="button"
                onClick={() => snapRef.current?.click()}
                className="px-3.5 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold"
              >
                ถ่ายรูปมือถือ
              </button>
              <button
                type="button"
                onClick={stopCam}
                className="px-3.5 py-1.5 rounded-full bg-slate-200 text-slate-700 text-xs font-semibold"
              >
                − ยุบกล้อง
              </button>
            </div>
          </div>
        )}

        {iotOpen && (
          <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">บันทึกค่า IoT / ความดัน</span>
              <button
                type="button"
                onClick={() => setIotOpen(false)}
                aria-label="ยุบแผง IoT"
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold flex items-center justify-center"
              >
                −
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={bpSys}
                onChange={(e) => setBpSys(e.target.value)}
                placeholder="SYS"
                className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800"
              />
              <input
                type="number"
                value={bpDia}
                onChange={(e) => setBpDia(e.target.value)}
                placeholder="DIA"
                className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800"
              />
              <input
                type="number"
                value={pulse}
                onChange={(e) => setPulse(e.target.value)}
                placeholder="ชีพจร"
                className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (!bpSys && !bpDia && !pulse) return;
                const r = `ความดัน ${bpSys || '-'}/${bpDia || '-'} ชีพจร ${pulse || '-'}`;
                handleSend(`วิเคราะห์ค่านี้และซักอาการให้หน่อยค่ะ: ${r}`, r);
                setBpSys('');
                setBpDia('');
                setPulse('');
                setIotOpen(false);
                setToolsOpen(false);
              }}
              className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              ส่งค่าให้มีมี่วิเคราะห์
            </button>
          </div>
        )}

        <div
          className={`p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200/80 space-y-3.5 overflow-y-auto transition-all ${
            compactChat ? 'h-[230px]' : 'h-[400px]'
          }`}
        >
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 ${
                  m.sender === 'user'
                    ? 'bg-[#e8eef8] text-slate-900 rounded-br-sm'
                    : highCtr
                    ? 'bg-amber-50 border border-amber-300 text-slate-950 rounded-bl-sm'
                    : 'bg-transparent text-slate-800 rounded-bl-sm'
                }`}
              >
                {m.imagePreview && (
                  <img
                    src={m.imagePreview}
                    alt="รูปอาการ"
                    className="mb-2 max-h-44 rounded-xl object-cover border border-slate-200"
                  />
                )}
                <div className={`${largeTxt ? 'text-base' : 'text-sm'} whitespace-pre-line leading-relaxed`}>
                  {m.sender === 'mimi' ? sanitizeMimiReply(m.text, friendlyName) : m.text}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-3 text-[11px] text-slate-500">
                  <span>
                    {m.time}
                    {m.sender === 'mimi' ? ` • ${formatProviderBadge(m.provider, uiLang)}` : ''}
                  </span>
                  {m.sender === 'mimi' && (
                    <button
                      type="button"
                      onClick={() => speakMsg(m.id, m.text)}
                      className={`px-2.5 py-0.5 rounded-full font-medium transition ${
                        speakingId === m.id && isPlayingAudio
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {speakingId === m.id && isPlayingAudio ? 'หยุด' : 'ลำโพง'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {sending && (
            <div className="text-xs text-slate-500 animate-pulse">
              {uiLang === 'en'
                ? 'Mimi is analyzing and preparing follow-up questions...'
                : 'มีมี่กำลังวิเคราะห์และเตรียมคำถามซักอาการค่ะ...'}
            </div>
          )}
          {voiceStatus && (
            <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
              {voiceStatus}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {imgB64 && (
          <div className="p-2.5 rounded-2xl bg-white border border-emerald-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img src={imgB64} alt="ตัวอย่าง" className="w-11 h-11 rounded-xl object-cover" />
              <span className="text-xs font-semibold text-emerald-700">พร้อมวิเคราะห์ภาพ</span>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={sending}
                onClick={() => {
                  handleSend(input.trim() || 'ช่วยวิเคราะห์รูปภาพนี้และซักอาการให้หน่อยค่ะ');
                  setToolsOpen(false);
                }}
                className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-semibold"
              >
                วิเคราะห์เลย
              </button>
              <button
                type="button"
                onClick={() => setImgB64(null)}
                className="px-3 py-1 rounded-full bg-slate-100 text-rose-600 text-xs font-semibold"
              >
                − ลบ
              </button>
            </div>
          </div>
        )}

        <input
          ref={snapRef}
          type="file"
          accept="image/*"
          capture={facing}
          onChange={onPickFile}
          className="hidden"
        />
        <input ref={fileRef} type="file" accept="image/*" onChange={onPickFile} className="hidden" />

        {toolsOpen && (
          <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">เครื่องมือและทางลัดดูแลสุขภาพ</span>
              <button
                type="button"
                onClick={() => setToolsOpen(false)}
                title="ยุบแผงเครื่องมือ"
                aria-label="ยุบแผงเครื่องมือ"
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold flex items-center justify-center transition"
              >
                −
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setFacing('user');
                  setCamOpen(true);
                  setToolsOpen(false);
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-medium"
              >
                กล้องส่องหน้า/ดูอาการ
              </button>
              <button
                type="button"
                onClick={() => {
                  snapRef.current?.click();
                  setToolsOpen(false);
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-medium"
              >
                ถ่ายรูปมือถือ
              </button>
              <button
                type="button"
                onClick={() => {
                  fileRef.current?.click();
                  setToolsOpen(false);
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-medium"
              >
                เลือกรูป/เครื่องวัด
              </button>
              <button
                type="button"
                onClick={() => setIotOpen((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium ${
                  iotOpen ? 'bg-slate-900 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                IoT / ความดัน
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSend(
                    'ช่วยฟังเสียงไอและวิเคราะห์จังหวะลมหายใจให้หน่อยค่ะ ตอนนี้มีหายใจหอบหรือเจ็บหน้าอกไหมคะ'
                  );
                  setToolsOpen(false);
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-medium"
              >
                เสียงไอ/ลมหายใจ
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSend('เช็กการดื่มน้ำและกินยาประจำวันหน่อยค่ะ วันนี้ดื่มน้ำครบหรือยังคะ');
                  setToolsOpen(false);
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-medium"
              >
                น้ำดื่ม/กินยา
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSend(
                    'ขอคำแนะนำดูแลผู้สูงอายุวันนี้หน่อยค่ะ ทั้งเรื่องเดินทรงตัว ความดัน และการพักผ่อน'
                  );
                  setToolsOpen(false);
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-medium"
              >
                ดูแลผู้สูงอายุ
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSend('ขอคำแนะนำดูแลเด็กเล็กวันนี้หน่อยค่ะ เรื่องไข้ การกิน การนอน และอาการผิดปกติ');
                  setToolsOpen(false);
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-medium"
              >
                ดูแลเด็กเล็ก
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSend('ช่วยเช็กความจำ อารมณ์ และความเครียดของวันนี้ให้หน่อยค่ะ');
                  setToolsOpen(false);
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-medium"
              >
                ความจำ/อารมณ์
              </button>
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2 rounded-3xl bg-white border border-slate-200 px-2.5 py-1.5 shadow-sm"
        >
          <button
            type="button"
            onClick={() => setToolsOpen((v) => !v)}
            aria-label={toolsOpen ? 'ยุบเมนูเครื่องมือและทางลัด' : 'เปิดเมนูเครื่องมือและทางลัด'}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-lg font-bold flex items-center justify-center shrink-0 transition"
          >
            {toolsOpen ? '−' : '+'}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="พิมพ์อาการหรือคำถามให้มีมี่ดูแล..."
            className="flex-1 px-2 py-2 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || (!input.trim() && !imgB64)}
            className="px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-40 shrink-0 transition"
          >
            {sending ? '...' : 'ส่ง'}
          </button>
        </form>
      </div>
    </GlifeModuleTemplate>
  );
}




