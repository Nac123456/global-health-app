// แกนกลางมาตรฐานสากล G-LIFE: ดักปัญหาล่วงหน้า 5 ด้านสำหรับทุกโมดูลทั่วโลก

export interface GlobalLocaleInfo {
  language: string;
  timezone: string;
  countryHint: string;
  isThai: boolean;
}

export function detectUserLocale(): GlobalLocaleInfo {
  if (typeof navigator === 'undefined') {
    return { language: 'en', timezone: 'UTC', countryHint: 'GLOBAL', isThai: false };
  }
  const lang = (navigator.language || 'en').toLowerCase();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const isThai = lang.startsWith('th') || tz.includes('Bangkok');
  return {
    language: lang,
    timezone: tz,
    countryHint: isThai ? 'THAILAND' : 'GLOBAL',
    isThai,
  };
}

// ระบบส่งข้อมูลอัจฉริยะ: ป้องกันเน็ตค้าง (Timeout 15 วิ) + จัดการ Error อัตโนมัติ
export async function safeGlobalFetch<T = Record<string, unknown>>(
  url: string,
  options: RequestInit = {},
  timeoutMs = 15000
): Promise<{ ok: boolean; data?: T; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Timezone': Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error: String((json as { error?: string }).error || `เกิดข้อผิดพลาดจากระบบ (${res.status}) กรุณาลองใหม่อีกครั้งค่ะ`),
      };
    }
    return { ok: true, data: json as T };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, error: '⏱️ การเชื่อมต่อใช้เวลานานเกินไป (สัญญาณอินเทอร์เน็ตช้า) กรุณาลองกดส่งอีกครั้งค่ะ' };
    }
    return { ok: false, error: '📡 ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ในขณะนี้ กรุณาตรวจสอบอินเทอร์เน็ตค่ะ' };
  } finally {
    clearTimeout(timer);
  }
}

// ระบบป้องกันบอทและสแปมยิงถี่เกินกำหนด (In-Memory Rate Limiter)
const rateBucket = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxRequests = 25, windowMs = 60000): boolean {
  const now = Date.now();
  const current = rateBucket.get(key);
  if (!current || now > current.resetAt) {
    rateBucket.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= maxRequests) return false;
  current.count += 1;
  return true;
}
