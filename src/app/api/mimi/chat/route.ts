import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { generateGlifeAiReply } from '@/lib/glife-ai-router';
import { encryptForVault, detectIntrusionThreat } from '@/lib/glife-vault';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const message = String(body.message || '').trim();
    if (!message) {
      return NextResponse.json({ error: 'กรุณาพิมพ์ข้อความก่อนส่งค่ะ' }, { status: 400 });
    }

    const relationRole = String(body.relationRole || 'friend');
    const userGender = String(body.userGender || 'male');
    const mimiGender = String(body.mimiGender || 'female');
    const actorRef = String(body.actorRef || 'GUEST_USER');
    const preferredProvider = String(body.preferredProvider || 'auto');

    const ipAddr = req.headers.get('x-forwarded-for') || 'USER_CLIENT';
    const userAgentStr = req.headers.get('user-agent') || 'BROWSER';
    const threatCheck = detectIntrusionThreat(message);

    const roleDesc: Record<string, string> = {
      sibling: 'พี่น้องที่สนิทและห่วงใยกัน',
      friend: 'เพื่อนซี้ที่คอยรับฟังและให้กำลังใจ',
      lover: 'คนรักที่อบอุ่นและใส่ใจดูแล',
      parent: 'ครอบครัวที่คอยดูแลด้วยความรัก',
    };

    const prompt = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและเพื่อนคู่คิดของแพลตฟอร์ม G-LIFE Global Healthcare (เพศหญิง ลงท้ายด้วย "ค่ะ/นะคะ" เสมอ ห้ามใช้คำว่า "ครับ")
ความสัมพันธ์กับผู้ใช้งาน: ${roleDesc[relationRole] || 'เพื่อนที่ห่วงใย'} (ผู้สมัครเพศ: ${userGender}, มีมี่เพศ: ${mimiGender})
กฎการตอบ: ตอบอย่างอบอุ่น เป็นธรรมชาติ กระชับ เข้าใจง่าย และตอบกลับด้วยภาษาเดียวกันกับที่ผู้ใช้งานพิมพ์ถามมา
ข้อความจากผู้ใช้งาน: "${message}"`;

    const aiResult = await generateGlifeAiReply({
      prompt,
      rawMessage: message,
      preferredProvider,
      enableAutoLearn: !threatCheck.isThreat,
    });

    const reply = aiResult.reply;
    const usedProvider = aiResult.provider;

    // จัดเตรียมพิกัด 6 ทวีป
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

    const primaryGeo = geo6List.find((g: { ok?: boolean; lat?: number; lng?: number }) => g?.ok && g.lat && g.lng);
    const pointWKT = primaryGeo ? `POINT(${primaryGeo.lng} ${primaryGeo.lat})` : null;

    // ค้นหา user_id จากเบอร์โทรหรืออีเมล (ถ้ามี)
    let userId: string | null = null;
    if (actorRef && actorRef !== 'GUEST_USER') {
      const { data: uRows } = await supabaseAdmin
        .from('glife_users')
        .select('id')
        .or(`phone_or_ref.eq.${actorRef},email.eq.${actorRef}`)
        .limit(1);
      userId = uRows?.[0]?.id || null;
    }

    // 1. บันทึกลง glife_health_records (เข้ารหัสข้อมูลอัตโนมัติ)
    const { data: recordRow } = await supabaseAdmin
      .from('glife_health_records')
      .insert({
        user_id: userId,
        symptom_input: encryptForVault(`[MIMI_CHAT:${relationRole}:${userGender}->${mimiGender}] ${message}`),
        ai_summary: encryptForVault(reply),
        severity_level: 'MIMI_CHAT',
        location: pointWKT,
      })
      .select()
      .single();

    // 2. เข้ารหัสชุดข้อมูลลับสำหรับผู้บริหาร (พี่ก้อง & พี่ญาสิณี)
    const secretVaultString = encryptForVault(
      JSON.stringify({
        user: actorRef,
        question: message,
        ai_reply: reply,
        provider: usedProvider,
        time: new Date().toISOString(),
      })
    );

    // 3. บันทึกลง Log ชั้นที่ 1 (glife_ai_conversations)
    await supabaseAdmin.from('glife_ai_conversations').insert({
      user_id: userId,
      actor_ref: actorRef,
      relation_role: relationRole,
      user_message: threatCheck.isThreat ? `[BLOCKED_PAYLOAD] ${message.slice(0, 40)}` : encryptForVault(message),
      ai_reply: encryptForVault(reply),
      encrypted_payload: secretVaultString,
      ai_provider: usedProvider,
      ...gpsFields,
    });

    // 4. บันทึกลง Log ชั้นที่ 2 ถาวรห้ามลบ 100% (glife_immutable_security_log)
    await supabaseAdmin.from('glife_immutable_security_log').insert({
      target_user_id: userId,
      staff_or_actor: actorRef,
      menu_visited: '2. AI มีมี่ คุยกับผู้ใช้งาน [โมดูล: MimiAiChatModule]',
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

    return NextResponse.json({
      ok: true,
      reply,
      provider: usedProvider,
      record: recordRow,
      relationRole,
      userGender,
      mimiGender,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'มีมี่ขัดข้องชั่วคราว' }, { status: 500 });
  }
}
