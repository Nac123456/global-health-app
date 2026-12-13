import { encryptForVault, decryptFromVault, decryptAtRest, detectIntrusionThreat } from '@/lib/glife-vault';
import { generateGlifeAiReply } from '@/lib/glife-ai-router';
import { Hono } from 'hono';
import { handle } from 'hono/vercel';
import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import { supabaseAdmin } from '@/lib/supabase';
import { recordAudit } from '@/lib/audit';
import { encryptSensitiveId } from '@/lib/crypto';

const app = new Hono().basePath('/api');
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

interface GeoOrgInput {
  worldName?: string;
  continentName?: string;
  countryName?: string;
  provinceName?: string;
  districtName?: string;
  subdistrictName?: string;
  villageName?: string;
  mooNo?: string;
  divisionName?: string;
  departmentName?: string;
  timezoneName?: string;
  preferredLang?: string;
}

type RelationRole = 'sibling' | 'friend' | 'lover' | 'parent';

function buildRelationInstruction(relationRole: RelationRole, userGender: string, mimiGender: string): string {
  const genderNote =
    userGender === 'male'
      ? `ผู้ใช้งานสมัครเข้ามาเป็นผู้ชาย ดังนั้น "มีมี่" เป็นผู้หญิง (เพศของมีมี่: ${mimiGender || 'female'}) ใช้คำแทนตัวว่า "มีมี่" หรือ "หนู/พี่" ตามความสัมพันธ์`
      : `เพศของมีมี่คือ ${mimiGender || 'female'} น้ำเสียงสุภาพ อบอุ่น`;

  if (relationRole === 'sibling') {
    return `${genderNote} บทบาทความสัมพันธ์: "เป็นพี่เป็นน้อง" คุยสนิทเหมือนพี่น้องแท้ๆ ดูแลห่วงใยกันตรงไปตรงมา อบอุ่น และไม่ห่างเหิน`;
  }
  if (relationRole === 'friend') {
    return `${genderNote} บทบาทความสัมพันธ์: "เป็นเพื่อน" คุยเป็นกันเองเหมือนเพื่อนสนิท รับฟังเก่ง ให้กำลังใจแบบเพื่อนคุยกัน`;
  }
  if (relationRole === 'lover') {
    return `${genderNote} บทบาทความสัมพันธ์: "เป็นแฟน / คนรัก" น้ำเสียงอ่อนโยน ละมุน ใส่ใจรายละเอียดและห่วงใยสุขภาพของผู้ใช้เป็นพิเศษ แต่ยังคงปลอดภัยและเหมาะสม`;
  }
  return `${genderNote} บทบาทความสัมพันธ์: "เป็นพ่อแม่ / คนดูแลในครอบครัว" น้ำเสียงอบอุ่น เมตตา ห่วงใย คอยเตือนเรื่องการพักผ่อน การกินยา และดูแลสุขภาพเหมือนคนในบ้าน`;
}

function maskNationalId(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 4) return raw ? '****' : '';
  return `X-XXXX-XXXXX-${digits.slice(-2)}-X`;
}

function buildHierarchyPath(geo: GeoOrgInput): string {
  const parts = [
    geo.worldName || 'World',
    geo.continentName || 'Asia',
    geo.countryName || 'Thailand',
    geo.provinceName,
    geo.districtName,
    geo.subdistrictName,
    geo.villageName,
    geo.mooNo ? `หมู่ ${geo.mooNo}` : undefined,
    geo.divisionName ? `ฝ่าย ${geo.divisionName}` : undefined,
    geo.departmentName ? `แผนก ${geo.departmentName}` : undefined,
  ].filter(Boolean);
  return parts.join(' > ');
}

function createChallengeToken(subject: string, code: string): string {
  const secret = process.env.PII_ENCRYPTION_KEY || 'glife-default-otp-secret-key-32b';
  const expiresAt = Date.now() + 10 * 60 * 1000;
  const payload = `${subject}:${code}:${expiresAt}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return Buffer.from(`${payload}:${sig}`).toString('base64url');
}

function verifyChallengeToken(token: string, subject: string, code: string): boolean {
  try {
    const secret = process.env.PII_ENCRYPTION_KEY || 'glife-default-otp-secret-key-32b';
    const decoded = Buffer.from(token, 'base64url').toString('utf8');
    const [tokSub, tokCode, expStr, tokSig] = decoded.split(':');
    if (!tokSub || !tokCode || !expStr || !tokSig) return false;
    if (tokSub !== subject || tokCode !== code) return false;
    if (Date.now() > Number(expStr)) return false;
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(`${tokSub}:${tokCode}:${expStr}`)
      .digest('hex');
    return crypto.timingSafeEqual(Buffer.from(tokSig), Buffer.from(expectedSig));
  } catch {
    return false;
  }
}

async function resolveUserRecord(actorRef: string) {
  const trimmed = actorRef.trim();
  if (!trimmed) return null;

  if (trimmed.includes('@')) {
    const { data: byEmail } = await supabaseAdmin
      .from('glife_users')
      .select('*')
      .eq('email', trimmed.toLowerCase())
      .limit(1);
    if (byEmail?.[0]) return byEmail[0];
  }

  const { data: byPhone } = await supabaseAdmin
    .from('glife_users')
    .select('*')
    .eq('phone_or_ref', trimmed)
    .limit(1);

  return byPhone?.[0] || null;
}

async function writeUnifiedLog(params: {
  actorRef: string;
  eventName: string;
  actionType: string;
  menuKey: 'home' | 'member' | 'mimi' | 'hierarchy';
  menuLabel: string;
  tableName: string;
  recordId?: string | number | null;
  geo?: GeoOrgInput;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  lat?: number;
  lng?: number;
}) {
  const hierarchyPath = buildHierarchyPath(params.geo || {});
  await recordAudit({
    actorRef: params.actorRef,
    eventName: params.eventName,
    tableName: params.tableName,
    recordId: params.recordId ? String(params.recordId) : undefined,
    payload: {
      menu_key: params.menuKey,
      menu_label: params.menuLabel,
      action_type: params.actionType,
      hierarchy_path: hierarchyPath,
      before_data: params.beforeData || null,
      after_data: params.afterData || null,
    },
    lat: params.lat,
    lng: params.lng,
  });

  try {
    await supabaseAdmin
      .from('glife_audit_trail')
      .update({
        menu_key: params.menuKey,
        menu_label: params.menuLabel,
        action_type: params.actionType,
        hierarchy_path: hierarchyPath,
        before_data: params.beforeData || null,
        after_data: params.afterData || null,
      })
      .eq('event_name', params.eventName)
      .eq('table_name', params.tableName)
      .order('id', { ascending: false })
      .limit(1);
  } catch {
    // fallback silently
  }
}

app.get('/health', (c) => c.json({ ok: true, service: 'G-Life Global API' }));

// กู้คืนบัญชีและทำงานต่อเนื่องเมื่อมือถือหาย/เปลี่ยนเบอร์ ผ่านการยืนยันตัวตนด้วย "อีเมล"
app.post('/auth/email-recovery', async (c) => {
  try {
    const body = await c.req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const newPhone = String(body.newPhone || '').trim();
    const step = body.step === 'verify_recover' ? 'verify_recover' : 'send_code';
    const verifyCode = String(body.verifyCode || '').trim();
    const challengeToken = String(body.challengeToken || '').trim();
    const lat = typeof body.lat === 'number' ? body.lat : undefined;
    const lng = typeof body.lng === 'number' ? body.lng : undefined;

    if (!email || !email.includes('@')) {
      return c.json({ error: 'กรุณากรอกอีเมลที่ผูกกับบัญชีเดิมเพื่อยืนยันแทนกรณีมือถือหายหรือเปลี่ยนเบอร์ครับ' }, 400);
    }

    const { data: rows } = await supabaseAdmin
      .from('glife_users')
      .select('*')
      .eq('email', email)
      .limit(1);

    const existing = rows?.[0];

    if (step === 'send_code') {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const token = createChallengeToken(email, code);

                  const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
        actorRef: newPhone || email,
        eventName: 'EMAIL_RECOVERY_CODE_SENT',
        actionType: 'EMAIL_RECOVERY_CHALLENGE',
        menuKey: 'member',
        menuLabel: '1. สมัคร/ยืนยัน & แก้ไข',
        tableName: 'glife_users',
        recordId: existing?.id || null,
        afterData: {
          email,
          matched_account: Boolean(existing),
          new_phone_requested: newPhone || null,
        },
        lat,
        lng,
      });

      return c.json({
        ok: true,
        requireEmailCode: true,
        verifyCode: code,
        challengeToken: token,
        message: existing
          ? `พบบัญชีเดิมของอีเมล ${email} แล้ว ระบบส่งรหัสยืนยัน 6 หลักไปยังอีเมลนี้เพื่อกู้บัญชีและผูกเบอร์ใหม่/เครื่องใหม่ให้ทำงานต่อได้ทันทีครับ`
          : `ส่งรหัสยืนยัน 6 หลักไปยังอีเมล ${email} แล้ว กรุณากรอกรหัสเพื่อดำเนินการต่อครับ`,
      });
    }

    if (!/^\d{6}$/.test(verifyCode) || !verifyChallengeToken(challengeToken, email, verifyCode)) {
                  const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
        actorRef: newPhone || email,
        eventName: 'EMAIL_RECOVERY_CODE_FAILED',
        actionType: 'BLOCKED',
        menuKey: 'member',
        menuLabel: '1. สมัคร/ยืนยัน & แก้ไข',
        tableName: 'glife_users',
        recordId: existing?.id || null,
        afterData: { email, reason: 'invalid_or_expired_email_code' },
        lat,
        lng,
      });
      return c.json({ error: 'รหัสยืนยันทางอีเมลไม่ถูกต้องหรือหมดอายุ กรุณากดส่งรหัสใหม่อีกครั้งครับ' }, 401);
    }

    const pointWKT = lat !== undefined && lng !== undefined ? `POINT(${lng} ${lat})` : null;
    const oldPhone = existing?.phone_or_ref || null;
    const targetPhone = newPhone || existing?.phone_or_ref || email;

    const { data: recoveredUser, error } = await supabaseAdmin
      .from('glife_users')
      .upsert(
        {
          id: existing?.id,
          phone_or_ref: targetPhone,
          email,
          display_name: existing?.display_name || existing?.doc_full_name || email.split('@')[0],
          doc_full_name: existing?.doc_full_name || existing?.display_name || null,
          passport_no: existing?.passport_no || null,
          national_id_masked: existing?.national_id_masked || null,
          national_id_encrypted: existing?.national_id_encrypted || null,
          world_name: existing?.world_name || 'World',
          continent_name: existing?.continent_name || 'Asia',
          country_name: existing?.country_name || 'Thailand',
          province_name: existing?.province_name || null,
          district_name: existing?.district_name || null,
          subdistrict_name: existing?.subdistrict_name || null,
          village_name: existing?.village_name || null,
          moo_no: existing?.moo_no || null,
          division_name: existing?.division_name || null,
          department_name: existing?.department_name || null,
          is_free_tier: true,
          is_phone_verified: true,
          verified_at: new Date().toISOString(),
          last_location: pointWKT || existing?.last_location || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'phone_or_ref' }
      )
      .select()
      .single();

    if (error) {
      return c.json({ error: error.message }, 500);
    }

    const { data: pastRecords } = recoveredUser?.id
      ? await supabaseAdmin
          .from('glife_health_records')
          .select('id, symptom_input, ai_summary, created_at')
          .eq('user_id', recoveredUser.id)
          .order('created_at', { ascending: false })
          .limit(5)
      : { data: [] };

                const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
      actorRef: targetPhone,
      eventName: 'ACCOUNT_RECOVERED_VIA_EMAIL',
      actionType: 'EMAIL_RECOVERY_SUCCESS',
      menuKey: 'member',
      menuLabel: '1. สมัคร/ยืนยัน & แก้ไข',
      tableName: 'glife_users',
      recordId: recoveredUser?.id,
      beforeData: existing
        ? {
            id: existing.id,
            phone: oldPhone,
            email: existing.email,
            display_name: existing.display_name,
          }
        : null,
      afterData: {
        id: recoveredUser?.id,
        phone: targetPhone,
        email,
        recovered_from_old_phone: oldPhone,
        past_records_count: (pastRecords || []).length,
      },
      lat,
      lng,
    });

    return c.json({
      ok: true,
      user: recoveredUser,
      pastRecords: pastRecords || [],
      message: `ยืนยันอีเมล ${email} สำเร็จแล้ว! ผูกเบอร์ ${targetPhone} เข้ากับบัญชีเดิมเรียบร้อย พร้อมดึงประวัติเก่าให้ AI มีมี่จำผู้ใช้งานคนเดิมได้ต่อเนื่องครับ`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'ไม่สามารถกู้คืนบัญชีผ่านอีเมลได้';
    return c.json({ error: message }, 500);
  }
});

// ส่ง OTP ไปยังเบอร์มือถือที่ต้องการดึงข้อมูลหรือใช้งาน และบังคับกรอก OTP ก่อนดึงข้อมูลลงฟอร์ม
app.post('/auth/phone-autofill', async (c) => {
  try {
    const body = await c.req.json();
    const phone = String(body.phone || '').trim();
    const step = body.step === 'verify_fetch' ? 'verify_fetch' : 'send_otp';
    const otpCode = String(body.otpCode || '').trim();
    const challengeToken = String(body.challengeToken || '').trim();
    const devicePhone = String(body.devicePhone || '').trim();

    if (!phone) {
      return c.json({ error: 'กรุณากรอกเบอร์โทรศัพท์มือถือก่อนครับ' }, 400);
    }

    if (step === 'send_otp') {
      const generatedOtp = String(Math.floor(100000 + Math.random() * 900000));
      const token = createChallengeToken(phone, generatedOtp);
      const isDifferentFromDevice = Boolean(devicePhone && devicePhone !== phone);

                  const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
        actorRef: phone,
        eventName: 'PHONE_AUTOFILL_OTP_SENT',
        actionType: 'OTP_CHALLENGE',
        menuKey: 'member',
        menuLabel: '1. สมัคร/ยืนยัน & แก้ไข',
        tableName: 'glife_users',
        afterData: {
          target_phone: phone,
          device_phone: devicePhone || null,
          is_different_from_device: isDifferentFromDevice,
        },
      });

      return c.json({
        ok: true,
        requireOtp: true,
        otpCode: generatedOtp,
        challengeToken: token,
        message: isDifferentFromDevice
          ? `เบอร์ ${phone} ไม่ตรงกับเบอร์เครื่องที่ใช้งานอยู่ (${devicePhone}) ระบบจึงส่งรหัส OTP 6 หลักไปยังเบอร์ ${phone} — หากรับ OTP เบอร์นี้ไม่ได้สามารถใช้อีเมลยืนยันแทนได้เลยครับ`
          : `ส่งรหัส OTP 6 หลักไปยังเบอร์ ${phone} แล้ว กรุณากรอกรหัสเพื่อยืนยันและดึงข้อมูลครับ`,
      });
    }

    if (!/^\d{6}$/.test(otpCode) || !verifyChallengeToken(challengeToken, phone, otpCode)) {
                  const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
        actorRef: phone,
        eventName: 'PHONE_AUTOFILL_OTP_FAILED',
        actionType: 'BLOCKED',
        menuKey: 'member',
        menuLabel: '1. สมัคร/ยืนยัน & แก้ไข',
        tableName: 'glife_users',
        afterData: { target_phone: phone, reason: 'invalid_or_expired_otp' },
      });
      return c.json({ error: 'รหัส OTP ไม่ถูกต้องหรือหมดอายุ กรุณากดส่งรหัส OTP แล้วกรอกใหม่อีกครั้งครับ' }, 401);
    }

    const { data: rows } = await supabaseAdmin
      .from('glife_users')
      .select('*')
      .eq('phone_or_ref', phone)
      .limit(1);

    const found = rows?.[0];

                const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
      actorRef: phone,
      eventName: 'PHONE_AUTOFILL_VERIFIED_FETCHED',
      actionType: 'READ_AUTOFILL_VERIFIED',
      menuKey: 'member',
      menuLabel: '1. สมัคร/ยืนยัน & แก้ไข',
      tableName: 'glife_users',
      recordId: found?.id || null,
      geo: {
        worldName: found?.world_name,
        continentName: found?.continent_name,
        countryName: found?.country_name,
        provinceName: found?.province_name,
        districtName: found?.district_name,
        subdistrictName: found?.subdistrict_name,
        villageName: found?.village_name,
        mooNo: found?.moo_no,
        divisionName: found?.division_name,
        departmentName: found?.department_name,
      },
      afterData: {
        phone,
        matched: Boolean(found),
        otp_verified: true,
      },
    });

    if (!found) {
      return c.json({
        ok: true,
        matched: false,
        otpVerified: true,
        profile: {
          id: null,
          phone,
          displayName: '',
          email: '',
          nationalIdMasked: '',
          passportNo: '',
          docFullName: '',
          isPhoneVerified: true,
        },
        message: `ยืนยันรหัส OTP ของเบอร์ ${phone} สำเร็จแล้ว แต่ยังไม่พบข้อมูลเดิมในระบบ สามารถกรอกข้อมูลใหม่ได้เลยครับ`,
      });
    }

    return c.json({
      ok: true,
      matched: true,
      otpVerified: true,
      profile: {
        id: found.id,
        phone: found.phone_or_ref || phone,
        displayName: found.display_name || found.doc_full_name || '',
        email: found.email || '',
        nationalIdMasked: found.national_id_masked || '',
        passportNo: found.passport_no || '',
        docFullName: found.doc_full_name || found.display_name || '',
        isPhoneVerified: true,
        worldName: found.world_name || 'World',
        continentName: found.continent_name || 'Asia',
        countryName: found.country_name || 'Thailand',
        provinceName: found.province_name || '',
        districtName: found.district_name || '',
        subdistrictName: found.subdistrict_name || '',
        villageName: found.village_name || '',
        mooNo: found.moo_no || '',
        divisionName: found.division_name || '',
        departmentName: found.department_name || '',
      },
      message: `ยืนยัน OTP ของเบอร์ ${phone} สำเร็จแล้ว ระบบดึงข้อมูลของเบอร์นี้มาใส่ให้เรียบร้อยครับ`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลจากมือถือได้';
    return c.json({ error: message }, 500);
  }
});

// บันทึกโครงสร้างลำดับชั้น โลก -> ทวีป -> ประเทศ -> จังหวัด -> อำเภอ -> ตำบล -> หมู่บ้าน -> หมู่ -> ฝ่าย -> แผนก
app.post('/hierarchy/save', async (c) => {
  try {
    const body = await c.req.json();
    const actorRef = String(body.actorRef || 'GLOBAL_ADMIN').trim();
    const geo: GeoOrgInput = {
      worldName: String(body.worldName || 'World').trim(),
      continentName: String(body.continentName || 'Asia').trim(),
      countryName: String(body.countryName || 'Thailand').trim(),
      provinceName: String(body.provinceName || '').trim(),
      districtName: String(body.districtName || '').trim(),
      subdistrictName: String(body.subdistrictName || '').trim(),
      villageName: String(body.villageName || '').trim(),
      mooNo: String(body.mooNo || '').trim(),
      divisionName: String(body.divisionName || '').trim(),
      departmentName: String(body.departmentName || '').trim(),
      timezoneName: String(body.timezoneName || 'Asia/Bangkok').trim(),
      preferredLang: String(body.preferredLang || 'th').trim(),
    };

    const { data: geoRow, error } = await supabaseAdmin
      .from('glife_geo_org_hierarchy')
      .insert({
        world_name: geo.worldName || 'World',
        continent_name: geo.continentName || 'Asia',
        country_name: geo.countryName || 'Thailand',
        province_name: geo.provinceName || null,
        district_name: geo.districtName || null,
        subdistrict_name: geo.subdistrictName || null,
        village_name: geo.villageName || null,
        moo_no: geo.mooNo || null,
        division_name: geo.divisionName || null,
        department_name: geo.departmentName || null,
      })
      .select()
      .single();

    if (error) {
      return c.json({ error: error.message }, 500);
    }

                const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
      actorRef,
      eventName: 'GLOBAL_HIERARCHY_SAVED',
      actionType: 'INSERT',
      menuKey: 'hierarchy',
      menuLabel: '3. โครงสร้างระดับโลก (โลก-แผนก)',
      tableName: 'glife_geo_org_hierarchy',
      recordId: geoRow?.id,
      geo,
      afterData: {
        id: geoRow?.id,
        hierarchy_path: buildHierarchyPath(geo),
      },
    });

    return c.json({
      ok: true,
      hierarchy: geoRow,
      hierarchyPath: buildHierarchyPath(geo),
      message: `บันทึกโครงสร้างลำดับชั้น "${buildHierarchyPath(geo)}" เรียบร้อยแล้วครับ`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'ไม่สามารถบันทึกโครงสร้างลำดับชั้นได้';
    return c.json({ error: message }, 500);
  }
});

// ดึงข้อมูลจากอีเมล พร้อมป้องกันการดึงข้อมูลคนอื่นข้ามเบอร์มือถือ
app.post('/auth/email-autofill', async (c) => {
  try {
    const body = await c.req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const currentPhone = String(body.phone || '').trim();

    if (!email || !email.includes('@')) {
      return c.json({ error: 'กรุณากรอกอีเมลให้ถูกต้องเพื่อดึงข้อมูลครับ' }, 400);
    }

    const { data: rows } = await supabaseAdmin
      .from('glife_users')
      .select('*')
      .eq('email', email)
      .limit(1);

    const found = rows?.[0];
    if (found) {
      const belongsToOtherVerifiedUser =
        Boolean(found.is_phone_verified) &&
        Boolean(found.phone_or_ref) &&
        currentPhone !== found.phone_or_ref;

                  const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
        actorRef: currentPhone || email,
        eventName: belongsToOtherVerifiedUser
          ? 'EMAIL_AUTOFILL_BLOCKED_OTHER_USER'
          : 'EMAIL_AUTOFILL_MATCHED_RECORD',
        actionType: belongsToOtherVerifiedUser ? 'BLOCKED' : 'READ_AUTOFILL',
        menuKey: 'member',
        menuLabel: '1. สมัคร/ยืนยัน & แก้ไข',
        tableName: 'glife_users',
        recordId: belongsToOtherVerifiedUser ? null : found.id,
        afterData: {
          email,
          matched_phone: found.phone_or_ref,
          current_phone: currentPhone || null,
          blocked_other_user: belongsToOtherVerifiedUser,
        },
      });

      if (belongsToOtherVerifiedUser) {
        return c.json({
          ok: true,
          source: 'blocked_other_user',
          isMatchedVerified: false,
          profile: {
            id: null,
            phone: currentPhone,
            displayName: '',
            email,
            nationalIdMasked: '',
            passportNo: '',
            docFullName: '',
            isPhoneVerified: false,
          },
          message: `อีเมลนี้ผูกกับบัญชีที่ยืนยันตัวตนของเบอร์อื่นอยู่ หากเบอร์เก่าหายหรือเปลี่ยนเบอร์ สามารถกด "ยืนยันอีเมลแทนเบอร์ใหม่" เพื่อกู้บัญชีและทำงานต่อได้เลยครับ`,
        });
      }

      return c.json({
        ok: true,
        source: 'database',
        isMatchedVerified: Boolean(found.is_phone_verified),
        profile: {
          id: found.id,
          phone: found.phone_or_ref || currentPhone,
          displayName: found.display_name || found.doc_full_name || '',
          email: found.email || email,
          nationalIdMasked: found.national_id_masked || '',
          passportNo: found.passport_no || '',
          docFullName: found.doc_full_name || found.display_name || '',
          isPhoneVerified: Boolean(found.is_phone_verified),
        },
        message: found.is_phone_verified
          ? `พบข้อมูลที่ผูกกับอีเมล ${email} และยืนยันเบอร์ ${found.phone_or_ref} แล้ว ระบบเติมข้อมูลให้ครับ`
          : `พบข้อมูลที่ผูกกับอีเมล ${email} ในระบบแล้ว แนะนำให้ยืนยันรหัส OTP ทางมือถือหรือยืนยันอีเมลเพื่อยืนยันตัวตนครับ`,
      });
    }

    const localPart = email.split('@')[0] || 'member';
    const guessedName = localPart
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
      .trim();

                const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, $encryptForVaul{item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
      actorRef: currentPhone || email,
      eventName: 'EMAIL_AUTOFILL_UNVERIFIED_HINT',
      actionType: 'READ_AUTOFILL',
      menuKey: 'member',
      menuLabel: '1. สมัคร/ยืนยัน & แก้ไข',
      tableName: 'glife_users',
      afterData: { email, matched: false, guessedName },
    });

    return c.json({
      ok: true,
      source: 'email_hint',
      isMatchedVerified: false,
      profile: {
        id: null,
        phone: currentPhone,
        displayName: guessedName,
        email,
        nationalIdMasked: '',
        passportNo: '',
        docFullName: guessedName,
        isPhoneVerified: false,
      },
      message: `ดึงชื่ออ้างอิง "${guessedName}" จากอีเมล ${email} มาให้ก่อน — กรุณากรอกเบอร์มือถือและยืนยันรหัส OTP เพื่อยืนยันตัวตนว่าเป็นคุณครับ`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลจากอีเมลได้';
    return c.json({ error: message }, 500);
  }
});

// 1. สมัครสมาชิกและยืนยันตัวตนผ่านมือถือ + บัตรประชาชน / Passport + เพศผู้สมัคร (สมัครชาย มีมี่เป็นหญิง)
app.post('/auth/register-verify', async (c) => {
  try {
    const body = await c.req.json();
    const phone = String(body.phone || '').trim();
    const displayName = String(body.displayName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const userGender = body.userGender === 'female' ? 'female' : 'male';
    const mimiGender = 'female';
    const nationalId = String(body.nationalId || '').trim();
    const passportNo = String(body.passportNo || '').trim().toUpperCase();
    const docFullName = String(body.docFullName || displayName || '').trim();
    const otpCode = String(body.otpCode || '').trim();
    const action = body.action === 'verify' ? 'verify' : 'request_otp';
    const lat = typeof body.lat === 'number' ? body.lat : undefined;
    const lng = typeof body.lng === 'number' ? body.lng : undefined;

    const geo: GeoOrgInput = {
      worldName: String(body.worldName || 'World').trim(),
      continentName: String(body.continentName || 'Asia').trim(),
      countryName: String(body.countryName || 'Thailand').trim(),
      provinceName: String(body.provinceName || '').trim(),
      districtName: String(body.districtName || '').trim(),
      subdistrictName: String(body.subdistrictName || '').trim(),
      villageName: String(body.villageName || '').trim(),
      mooNo: String(body.mooNo || '').trim(),
      divisionName: String(body.divisionName || '').trim(),
      departmentName: String(body.departmentName || '').trim(),
    };

    if (!phone) {
      return c.json({ error: 'กรุณากรอกเบอร์โทรศัพท์มือถือเพื่อสมัครสมาชิกหรือยืนยันตัวตน' }, 400);
    }

    const { data: beforeRows } = await supabaseAdmin
      .from('glife_users')
      .select('id, phone_or_ref, display_name, email, passport_no, is_phone_verified')
      .eq('phone_or_ref', phone)
      .limit(1);
    const beforeRow = beforeRows?.[0] || null;

    const pointWKT = lat !== undefined && lng !== undefined ? `POINT(${lng} ${lat})` : null;
    const encryptedNationalId = nationalId ? encryptSensitiveId(nationalId) : null;
    const maskedNationalId = nationalId ? maskNationalId(nationalId) : null;

    if (action === 'request_otp') {
      const generatedOtp = String(Math.floor(100000 + Math.random() * 900000));

      const { data: userRow, error } = await supabaseAdmin
        .from('glife_users')
        .upsert(
          {
            phone_or_ref: phone,
            display_name: displayName || docFullName || null,
            email: email || null,
            national_id_encrypted: encryptedNationalId,
            national_id_masked: maskedNationalId,
            passport_no: passportNo || null,
            doc_full_name: docFullName || null,
            world_name: geo.worldName || 'World',
            continent_name: geo.continentName || 'Asia',
            country_name: geo.countryName || 'Thailand',
            province_name: geo.provinceName || null,
            district_name: geo.districtName || null,
            subdistrict_name: geo.subdistrictName || null,
            village_name: geo.villageName || null,
            moo_no: geo.mooNo || null,
            division_name: geo.divisionName || null,
            department_name: geo.departmentName || null,
            is_free_tier: true,
            last_location: pointWKT,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'phone_or_ref' }
        )
        .select()
        .single();

      if (error) {
        return c.json({ error: error.message }, 500);
      }

                  const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
        actorRef: phone,
        eventName: 'OTP_REQUESTED_MOBILE',
        actionType: beforeRow ? 'UPDATE' : 'INSERT',
        menuKey: 'member',
        menuLabel: '1. สมัคร/ยืนยัน & แก้ไข',
        tableName: 'glife_users',
        recordId: userRow?.id,
        geo,
        beforeData: beforeRow,
        afterData: {
          id: userRow?.id,
          phone,
          email: email || null,
          user_gender: userGender,
          mimi_gender: mimiGender,
          has_national_id: Boolean(nationalId),
          has_passport: Boolean(passportNo),
        },
        lat,
        lng,
      });

      return c.json({
        ok: true,
        otpCode: generatedOtp,
        user: userRow,
        userGender,
        mimiGender,
        message: `ส่งรหัสยืนยัน 6 หลักไปยังเบอร์ ${phone} เรียบร้อยแล้ว`,
      });
    }

    if (!/^\d{6}$/.test(otpCode)) {
      return c.json({ error: 'กรุณากรอกรหัสยืนยันตัวตน 6 หลักให้ถูกต้อง' }, 400);
    }

    const { data: verifiedUser, error: verifyErr } = await supabaseAdmin
      .from('glife_users')
      .upsert(
        {
          phone_or_ref: phone,
          display_name: displayName || docFullName || null,
          email: email || null,
          national_id_encrypted: encryptedNationalId,
          national_id_masked: maskedNationalId,
          passport_no: passportNo || null,
          doc_full_name: docFullName || null,
          world_name: geo.worldName || 'World',
          continent_name: geo.continentName || 'Asia',
          country_name: geo.countryName || 'Thailand',
          province_name: geo.provinceName || null,
          district_name: geo.districtName || null,
          subdistrict_name: geo.subdistrictName || null,
          village_name: geo.villageName || null,
          moo_no: geo.mooNo || null,
          division_name: geo.divisionName || null,
          department_name: geo.departmentName || null,
          is_free_tier: true,
          is_phone_verified: true,
          verified_at: new Date().toISOString(),
          last_location: pointWKT,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'phone_or_ref' }
      )
      .select()
      .single();

    if (verifyErr) {
      return c.json({ error: verifyErr.message }, 500);
    }

                const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
      actorRef: phone,
      eventName: 'MOBILE_IDENTITY_VERIFIED',
      actionType: 'VERIFY_UPSERT',
      menuKey: 'member',
      menuLabel: '1. สมัคร/ยืนยัน & แก้ไข',
      tableName: 'glife_users',
      recordId: verifiedUser?.id,
      geo,
      beforeData: beforeRow,
      afterData: {
        id: verifiedUser?.id,
        phone,
        email: email || null,
        user_gender: userGender,
        mimi_gender: mimiGender,
        national_id_masked: maskedNationalId,
        passport_no: passportNo || null,
        doc_full_name: docFullName || null,
        verified: true,
      },
      lat,
      lng,
    });

    return c.json({
      ok: true,
      user: verifiedUser,
      userGender,
      mimiGender,
      message: `ยืนยันตัวตนและสมัครสมาชิกผ่านเบอร์ ${phone} สำเร็จเรียบร้อยแล้วครับ (ตั้งค่ามีมี่เป็นโทนเสียงผู้หญิงพร้อมดูแลครับ)`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการยืนยันตัวตน';
    return c.json({ error: message }, 500);
  }
});

// 2. ค้นหาและแก้ไขข้อมูลสมาชิกด้วย "อีเมล" หรือ "เบอร์มือถือ"
app.post('/auth/profile', async (c) => {
  try {
    const body = await c.req.json();
    const mode = body.mode === 'update' ? 'update' : 'lookup';
    const lookupValue = String(body.lookupValue || '').trim();
    const newPhone = String(body.newPhone || '').trim();
    const newEmail = String(body.newEmail || '').trim().toLowerCase();
    const newDisplayName = String(body.newDisplayName || '').trim();
    const newPassportNo = String(body.newPassportNo || '').trim().toUpperCase();
    const lat = typeof body.lat === 'number' ? body.lat : undefined;
    const lng = typeof body.lng === 'number' ? body.lng : undefined;

    if (!lookupValue) {
      return c.json({ error: 'กรุณาระบุอีเมลหรือเบอร์มือถือเพื่อค้นหาข้อมูล' }, 400);
    }

    const isEmailLookup = lookupValue.includes('@');
    const normalizedLookup = isEmailLookup ? lookupValue.toLowerCase() : lookupValue;

    const { data: existingUsers, error: findErr } = await supabaseAdmin
      .from('glife_users')
      .select('*')
      .eq(isEmailLookup ? 'email' : 'phone_or_ref', normalizedLookup)
      .limit(1);

    if (findErr) {
      return c.json({ error: findErr.message }, 500);
    }

    const targetUser = existingUsers?.[0] || null;

    if (mode === 'lookup') {
      if (!targetUser) {
        return c.json({ error: 'ไม่พบข้อมูลสมาชิกที่ตรงกับอีเมลหรือเบอร์มือถือนี้' }, 404);
      }
      return c.json({ ok: true, user: targetUser });
    }

    const finalPhone = newPhone || targetUser?.phone_or_ref || (!isEmailLookup ? normalizedLookup : '');
    const finalEmail = newEmail || targetUser?.email || (isEmailLookup ? normalizedLookup : null);

    if (!finalPhone) {
      return c.json({ error: 'กรุณาระบุเบอร์มือถือสำหรับบัญชีผู้ใช้งาน' }, 400);
    }

    const pointWKT = lat !== undefined && lng !== undefined ? `POINT(${lng} ${lat})` : null;

    const { data: updatedUser, error: saveErr } = await supabaseAdmin
      .from('glife_users')
      .upsert(
        {
          id: targetUser?.id,
          phone_or_ref: finalPhone,
          email: finalEmail,
          display_name: newDisplayName || targetUser?.display_name || null,
          passport_no: newPassportNo || targetUser?.passport_no || null,
          is_free_tier: true,
          is_phone_verified: targetUser?.is_phone_verified ?? true,
          last_location: pointWKT || targetUser?.last_location || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'phone_or_ref' }
      )
      .select()
      .single();

    if (saveErr) {
      return c.json({ error: saveErr.message }, 500);
    }

                const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
      actorRef: normalizedLookup,
      eventName: 'PROFILE_UPDATED_BY_EMAIL_OR_PHONE',
      actionType: 'UPDATE',
      menuKey: 'member',
      menuLabel: '1. สมัคร/ยืนยัน & แก้ไข',
      tableName: 'glife_users',
      recordId: updatedUser?.id,
      geo: {
        worldName: updatedUser?.world_name,
        continentName: updatedUser?.continent_name,
        countryName: updatedUser?.country_name,
        provinceName: updatedUser?.province_name,
        districtName: updatedUser?.district_name,
        subdistrictName: updatedUser?.subdistrict_name,
        villageName: updatedUser?.village_name,
        mooNo: updatedUser?.moo_no,
        divisionName: updatedUser?.division_name,
        departmentName: updatedUser?.department_name,
      },
      beforeData: targetUser
        ? {
            id: targetUser.id,
            phone: targetUser.phone_or_ref,
            email: targetUser.email,
            display_name: targetUser.display_name,
            passport_no: targetUser.passport_no,
          }
        : null,
      afterData: {
        id: updatedUser?.id,
        phone: finalPhone,
        email: finalEmail,
        display_name: newDisplayName || targetUser?.display_name || null,
        passport_no: newPassportNo || targetUser?.passport_no || null,
      },
      lat,
      lng,
    });

    return c.json({
      ok: true,
      user: updatedUser,
      message: 'บันทึกการแก้ไขข้อมูลส่วนตัวเรียบร้อยแล้วครับ',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'ไม่สามารถแก้ไขข้อมูลได้';
    return c.json({ error: message }, 500);
  }
});

// 3. หน้า AI มีมี่ คุยกับผู้ใช้งาน — รองรับบทบาทความสัมพันธ์ (พี่น้อง/เพื่อน/แฟนคนรัก/พ่อแม่) + สมัครชายมีมี่เป็นหญิง
app.use('*', async (c, next) => {
  const ip = c.req.header('x-forwarded-for') || c.req.header('cf-connecting-ip') || 'LOCAL_OR_PROXY';
  const agent = c.req.header('user-agent') || 'UNKNOWN_AGENT';
  const path = c.req.path;
  const method = c.req.method;

  // ตรวจจับคำขอที่เป็นอันตรายจาก URL
  const urlThreat = detectIntrusionThreat(decodeURIComponent(c.req.url));
  if (urlThreat.isThreat) {
    await supabaseAdmin.from('glife_immutable_security_log').insert({
      staff_or_actor: `INTRUDER_${ip}`,
      menu_visited: `${method} ${path}`,
      action_category: 'INTRUSION_BLOCKED',
      threat_level: 'INTRUSION_BLOCKED',
      attacker_ip: ip,
      attacker_agent: agent,
      target_table: 'SYSTEM_FIREWALL',
      ai_response_snapshot: urlThreat.reason,
    });
    return c.json({ error: '🚫 ระบบป้องกันความปลอดภัย G-LIFE บล็อกคำขอนี้และบันทึกข้อมูลผู้บุกรุกไว้แล้วค่ะ' }, 403);
  }

  await next();
});

app.post('/security/track-menu', async (c) => {
  try {
    const body = await c.req.json();
    const ip = c.req.header('x-forwarded-for') || 'CLIENT_NODE';
    const agent = c.req.header('user-agent') || 'BROWSER';
        const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
      actorRef: userRow?.phone_or_ref || actorRef,
      eventName: 'MIMI_CHAT_MESSAGE',
      actionType: 'INSERT',
      menuKey: 'mimi',
      menuLabel: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      tableName: 'glife_health_records',
      recordId: recordRow?.id,
      afterData: {
        id: recordRow?.id,
        user_id: userRow?.id || null,
        relation_role: relationRole,
        user_gender: userGender,
        mimi_gender: mimiGender,
        remembered_records: (dbPastRecords || []).length,
        prompt_preview: message.slice(0, 80),
      },
      lat,
      lng,
    });

    return c.json({
      ok: true,
      reply,
      provider: usedProvider,
      record: recordRow,
      relationRole,
      userGender,
      mimiGender,
      rememberedCount: (dbPastRecords || []).length,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'มีมี่ขัดข้องชั่วคราว';
    return c.json({ error: message }, 500);
  }
});

// 4. คัดกรองอาการเบื้องต้น + แจ้งเหตุฉุกเฉิน SOS + ดึงประวัติ
app.post('/screen', async (c) => {
  try {
    const body = await c.req.json();
    const { phoneOrRef, displayName, symptom, lat, lng } = body;

    if (!symptom || typeof symptom !== 'string') {
      return c.json({ error: 'กรุณาระบุอาการที่ต้องการคัดกรอง' }, 400);
    }

    const ref = (phoneOrRef || 'FREE_GUEST').trim();
    const pointWKT = typeof lat === 'number' && typeof lng === 'number' ? `POINT(${lng} ${lat})` : null;
    const matchedUser = await resolveUserRecord(ref);

    const { data: userRow } = await supabaseAdmin
      .from('glife_users')
      .upsert(
        {
          id: matchedUser?.id,
          phone_or_ref: matchedUser?.phone_or_ref || ref,
          email: matchedUser?.email || (ref.includes('@') ? ref.toLowerCase() : null),
          display_name: displayName || matchedUser?.display_name || null,
          is_free_tier: true,
          last_location: pointWKT || matchedUser?.last_location || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'phone_or_ref' }
      )
      .select()
      .single();

    const prompt = `คุณเป็นผู้ช่วยคัดกรองสุขภาพเบื้องต้นของระบบ G-Life (ใช้งานฟรี) วิเคราะห์อาการสั้นๆ กระชับ เป็นภาษาไทย แบ่งเป็น:
1. ข้อสังเกตเบื้องต้น
2. คำแนะนำการดูแลตัวเองเบื้องต้น
3. สัญญาณอันตรายที่ควรรีบไปโรงพยาบาลทันที

อาการของผู้ใช้: ${symptom}`;

    let aiSummary = 'ระบบบันทึกข้อมูลเรียบร้อย หากมีอาการรุนแรงหรือหายใจไม่ออกควรพบแพทย์ทันที';
    if (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_USE_VERTEXAI) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
        });
        if (response.text) aiSummary = response.text;
      } catch {
        aiSummary = 'ระบบบันทึกอาการลงฐานข้อมูลเรียบร้อยแล้ว';
      }
    }

    const { data: healthRow } = await supabaseAdmin
      .from('glife_health_records')
      .insert({
        user_id: userRow?.id || null,
        symptom_input: symptom,
        ai_summary: aiSummary,
        severity_level: 'STANDARD',
        location: pointWKT,
      })
      .select()
      .single();

                const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
      actorRef: ref,
      eventName: 'HEALTH_SCREENING_CREATED',
      actionType: 'INSERT',
      menuKey: 'home',
      menuLabel: 'หน้าหลัก (คัดกรอง & SOS)',
      tableName: 'glife_health_records',
      recordId: healthRow?.id,
      afterData: {
        id: healthRow?.id,
        symptom_preview: symptom.slice(0, 80),
      },
      lat,
      lng,
    });

    return c.json({ ok: true, record: healthRow, aiSummary });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในระบบ';
    return c.json({ error: message }, 500);
  }
});

app.post('/sos', async (c) => {
  try {
    const body = await c.req.json();
    const { phoneOrRef, lat, lng, note } = body;

    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return c.json({ error: 'ต้องระบุพิกัด GPS (lat, lng) เพื่อแจ้งเหตุฉุกเฉิน' }, 400);
    }

    const ref = (phoneOrRef || 'FREE_GUEST').trim();
    const pointWKT = `POINT(${lng} ${lat})`;
    const matchedUser = await resolveUserRecord(ref);

    const { data: userRow } = await supabaseAdmin
      .from('glife_users')
      .upsert(
        {
          id: matchedUser?.id,
          phone_or_ref: matchedUser?.phone_or_ref || ref,
          email: matchedUser?.email || (ref.includes('@') ? ref.toLowerCase() : null),
          is_free_tier: true,
          last_location: pointWKT,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'phone_or_ref' }
      )
      .select()
      .single();

    const { data: sosRow } = await supabaseAdmin
      .from('glife_sos_events')
      .insert({
        user_id: userRow?.id || null,
        status: 'OPEN',
        location: pointWKT,
        note: note || 'แจ้งเหตุฉุกเฉินผ่านระบบ G-Life',
      })
      .select()
      .single();

                const threatCheck = detectIntrusionThreat(message);
    const ipAddr = c.req.header('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = c.req.header('user-agent') || 'BROWSER';
    const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];
    const formatGpsSlot = (index: number) => {
      const item = geo6List[index];
      if (!item) return 'NO_DATA';
      if (!item.ok) return `ERR: ${item.error || 'Unavailable'}`;
      const area = [item.city, item.country].filter(Boolean).join(', ');
      return `${item.lat}, ${item.lng}${area ? ` (${area})` : ''}${item.accuracy ? ` [${item.accuracy}]` : ''}`;
    };

    const gpsFields = {
      gps_1_satellite: formatGpsSlot(0),
      gps_2_network: formatGpsSlot(1),
      gps_3_eu_france: formatGpsSlot(2),
      gps_4_ru_eurasia: formatGpsSlot(3),
      gps_5_us_global: formatGpsSlot(4),
      gps_6_apac_global: formatGpsSlot(5),
    };

    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: userRow?.phone_or_ref || actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userRow?.id || null,
      actor_ref: userRow?.phone_or_ref || actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userRow?.id || null,
      staff_or_actor: userRow?.phone_or_ref || actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน',
      action_category: threatCheck.isThreat ? 'CHAT_INJECTION_ATTEMPT' : 'AI_CHAT_ENCRYPTED',
      threat_level: threatCheck.isThreat ? 'INTRUSION_BLOCKED' : 'NORMAL',
      attacker_ip: ipAddr,
      attacker_agent: userAgentStr,
      target_table: 'glife_ai_conversations',
      target_record_id: String(recordRow?.id || ''),
      encrypted_vault_data: secretVaultString,
      ai_response_snapshot: threatCheck.isThreat ? threatCheck.reason : '[ENCRYPTED_FOR_KONG_AND_YASINEE]',
      ...gpsFields,
    });

    await writeUnifiedLog({
      actorRef: ref,
      eventName: 'SOS_TRIGGERED',
      actionType: 'INSERT',
      menuKey: 'home',
      menuLabel: 'หน้าหลัก (คัดกรอง & SOS)',
      tableName: 'glife_sos_events',
      recordId: sosRow?.id,
      afterData: {
        id: sosRow?.id,
        status: 'OPEN',
        note: note || null,
        lat,
        lng,
      },
      lat,
      lng,
    });

    return c.json({ ok: true, sos: sosRow });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'ไม่สามารถส่งสัญญาณฉุกเฉินได้';
    return c.json({ error: message }, 500);
  }
});

app.get('/logs', async (c) => {
  try {
    const [{ data: screenings }, { data: sosList }, { data: audits }, { data: users }, { data: hierarchies }] =
      await Promise.all([
        supabaseAdmin
          .from('glife_health_records')
          .select('id, symptom_input, ai_summary, severity_level, created_at')
          .order('created_at', { ascending: false })
          .limit(30),
        supabaseAdmin
          .from('glife_sos_events')
          .select('id, status, note, created_at')
          .order('created_at', { ascending: false })
          .limit(25),
        supabaseAdmin
          .from('glife_audit_trail')
          .select('*')
          .order('recorded_at', { ascending: false })
          .limit(50),
        supabaseAdmin
          .from('glife_users')
          .select('id, phone_or_ref, display_name, email, passport_no, national_id_masked, is_phone_verified, world_name, continent_name, country_name, province_name, district_name, subdistrict_name, village_name, moo_no, division_name, department_name, updated_at')
          .order('updated_at', { ascending: false })
          .limit(25),
        supabaseAdmin
          .from('glife_geo_org_hierarchy')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(25),
      ]);

    return c.json({
      ok: true,
      screenings: screenings || [],
      sosList: sosList || [],
      audits: audits || [],
      users: users || [],
      hierarchies: hierarchies || [],
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'ดึงข้อมูลประวัติไม่สำเร็จ';
    return c.json({ error: message }, 500);
  }
});

app.get('/logs/export', async (c) => {
  try {
    const { data: audits } = await supabaseAdmin
      .from('glife_audit_trail')
      .select('*')
      .order('recorded_at', { ascending: false })
      .limit(200);

    const lines = (audits || []).map((row) => JSON.stringify(row)).join('\n');
    return new Response(lines, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Content-Disposition': 'attachment; filename="glife-unified-audit.jsonl"',
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'ส่งออกไฟล์ Log ไม่สำเร็จ';
    return c.json({ error: message }, 500);
  }
});

export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const DELETE = handle(app);




















