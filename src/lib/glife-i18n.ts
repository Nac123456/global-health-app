export type GlifeLangCode = 'th' | 'en' | 'zh' | 'ja' | 'lo' | 'vi' | 'ko' | 'ar';

export const GLOBAL_LANGUAGES: Array<{ code: GlifeLangCode; label: string; flag: string; currency: string; ratePerCoin: number }> = [
  { code: 'th', label: 'ไทย', flag: '🇹🇭', currency: 'THB', ratePerCoin: 1.0 },
  { code: 'en', label: 'English', flag: '🌐', currency: 'USD', ratePerCoin: 0.03 },
  { code: 'zh', label: '中文', flag: '🇨🇳', currency: 'CNY', ratePerCoin: 0.21 },
  { code: 'ja', label: '日本語', flag: '🇯🇵', currency: 'JPY', ratePerCoin: 4.5 },
  { code: 'lo', label: 'ລາວ', flag: '🇱🇦', currency: 'LAK', ratePerCoin: 650.0 },
  { code: 'vi', label: 'Tiếng Việt', flag: '🇻🇳', currency: 'VND', ratePerCoin: 750.0 },
  { code: 'ko', label: '한국어', flag: '🇰🇷', currency: 'KRW', ratePerCoin: 40.0 },
  { code: 'ar', label: 'العربية', flag: '🇦🇪', currency: 'AED', ratePerCoin: 0.11 },
];

const DICTIONARY: Record<GlifeLangCode, Record<string, string>> = {
  th: {
    appTagline: 'แพลตฟอร์มดูแลสุขภาพระดับโลก',
    menuMimi: '💖 มีมี่คู่ใจ',
    menuScreen: '🩺 คัดกรอง',
    menuVitals: '💓 ความดัน/ยา',
    menuWallet: '🪙 เหรียญ & บัญชี',
    menuSos: '🚨 SOS ฉุกเฉิน',
    welcomeTitle: 'ลงทะเบียนสุขภาพสากล G-LIFE',
    loginTab: '🔑 เข้าสู่ระบบ',
    registerTab: '🪪 สมัครสมาชิกใหม่',
    recoverTab: '📱 กู้คืนบัญชี / เปลี่ยนเบอร์',
    sendBtn: 'ส่ง',
  },
  en: {
    appTagline: 'Global Healthcare & AI Companion',
    menuMimi: '💖 Mimi AI',
    menuScreen: '🩺 Screening',
    menuVitals: '💓 Vitals & Meds',
    menuWallet: '🪙 Coins & Cloud',
    menuSos: '🚨 Global SOS',
    welcomeTitle: 'G-LIFE Global Health Registration',
    loginTab: '🔑 Sign In',
    registerTab: '🪪 Register',
    recoverTab: '📱 Recover Account',
    sendBtn: 'Send',
  },
  zh: {
    appTagline: '全球医疗保健与AI伴侣平台',
    menuMimi: '💖 咪咪助手',
    menuScreen: '🩺 症状筛查',
    menuVitals: '💓 血压与用药',
    menuWallet: '🪙 全球健康币',
    menuSos: '🚨 紧急求救',
    welcomeTitle: 'G-LIFE 全球健康注册',
    loginTab: '🔑 登录',
    registerTab: '🪪 新用户注册',
    recoverTab: '📱 找回账号',
    sendBtn: '发送',
  },
  ja: {
    appTagline: 'グローバル医療・AIパートナー',
    menuMimi: '💖 ミミAI',
    menuScreen: '🩺 症状チェック',
    menuVitals: '💓 血圧・お薬',
    menuWallet: '🪙 コイン管理',
    menuSos: '🚨 緊急SOS',
    welcomeTitle: 'G-LIFE グローバル医療登録',
    loginTab: '🔑 ログイン',
    registerTab: '🪪 新規登録',
    recoverTab: '📱 アカウント復旧',
    sendBtn: '送信',
  },
  lo: {
    appTagline: 'ແພລດຟອມດູແລສຸຂະພາບລະດັບໂລກ',
    menuMimi: '💖 ມີມີ້ຄູ່ໃຈ',
    menuScreen: '🩺 ກວດອາການ',
    menuVitals: '💓 ຄວາມດັນ/ຢາ',
    menuWallet: '🪙 ຫຼຽນ & ບັນຊີ',
    menuSos: '🚨 SOS ສຸກເສີນ',
    welcomeTitle: 'ລົງທະບຽນສຸຂະພາບສາກົນ G-LIFE',
    loginTab: '🔑 ເຂົ້າສູ່ລະບົບ',
    registerTab: '🪪 ສະໝັກໃໝ່',
    recoverTab: '📱 ກູ້ຄືນບັນຊີ',
    sendBtn: 'ສົ່ງ',
  },
  vi: {
    appTagline: 'Nền tảng Chăm sóc Sức khỏe Toàn cầu',
    menuMimi: '💖 Trợ lý Mimi',
    menuScreen: '🩺 Sàng lọc',
    menuVitals: '💓 Huyết áp & Thuốc',
    menuWallet: '🪙 Ví & Xu',
    menuSos: '🚨 Khẩn cấp SOS',
    welcomeTitle: 'Đăng ký Y tế Toàn cầu G-LIFE',
    loginTab: '🔑 Đăng nhập',
    registerTab: '🪪 Đăng ký mới',
    recoverTab: '📱 Khôi phục tài khoản',
    sendBtn: 'Gửi',
  },
  ko: {
    appTagline: '글로벌 헬스케어 AI 동반자',
    menuMimi: '💖 미미 AI',
    menuScreen: '🩺 증상 체크',
    menuVitals: '💓 혈압 및 복약',
    menuWallet: '🪙 코인 지갑',
    menuSos: '🚨 긴급 SOS',
    welcomeTitle: 'G-LIFE 글로벌 건강 등록',
    loginTab: '🔑 로그인',
    registerTab: '🪪 회원가입',
    recoverTab: '📱 계정 복구',
    sendBtn: '전송',
  },
  ar: {
    appTagline: 'منصة الرعاية الصحية العالمية',
    menuMimi: '💖 ميمي AI',
    menuScreen: '🩺 فحص الأعراض',
    menuVitals: '💓 الضغط والأدوية',
    menuWallet: '🪙 المحفظة',
    menuSos: '🚨 طوارئ SOS',
    welcomeTitle: 'التسجيل الصحي العالمي G-LIFE',
    loginTab: '🔑 تسجيل الدخول',
    registerTab: '🪪 تسجيل جديد',
    recoverTab: '📱 استعادة الحساب',
    sendBtn: 'إرسال',
  },
};

export function detectAutoLanguage(): GlifeLangCode {
  if (typeof navigator === 'undefined') return 'th';
  const navLang = (navigator.language || 'th').slice(0, 2).toLowerCase() as GlifeLangCode;
  return DICTIONARY[navLang] ? navLang : 'en';
}

export function tGlobal(lang: GlifeLangCode, key: string): string {
  return DICTIONARY[lang]?.[key] || DICTIONARY.en[key] || key;
}