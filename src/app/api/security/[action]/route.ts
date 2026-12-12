import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault, decryptFromVault } from '@/lib/glife-vault';
import { generateGlifeAiReply } from '@/lib/glife-ai-router';

export async function POST(req: NextRequest, context: { params: Promise<{ action: string }> }) {
  try {
    const { action } = await context.params;
    const body = await req.json().catch(() => ({}));
    const ip = req.headers.get('x-forwarded-for') || 'OWNER_CONSOLE';
    const agent = req.headers.get('user-agent') || 'BROWSER';

    // 1. ปลดล็อกตู้นิรภัยผู้บริหาร (พี่ก้อง & พี่ญาสิณี)
    if (action === 'vault-inspect') {
      const passcode = String(body.passcode || '').trim();
      const validPass = (process.env.GLIFE_OWNER_PASSCODE || 'KONG-YASINEE-2026').trim();

      if (passcode !== validPass) {
        await supabaseAdmin.from('glife_immutable_security_log').insert({
          staff_or_actor: `UNAUTHORIZED_${ip}`,
          menu_visited: 'SECURITY_VAULT',
          action_category: 'WRONG_PASSCODE_ALERT',
          threat_level: 'SUSPICIOUS',
          attacker_ip: ip,
          attacker_agent: agent,
          target_table: 'glife_immutable_security_log',
          ai_response_snapshot: 'มีผู้พยายามใส่รหัสผ่านตู้นิรภัยไม่ถูกต้อง!',
        });
        return NextResponse.json({ error: '❌ รหัสผ่านไม่ถูกต้อง! สิทธิ์ถอดรหัสสงวนไว้เฉพาะพี่ก้องและพี่ญาสิณีเท่านั้นค่ะ' }, { status: 401 });
      }

      const { data: logs, error } = await supabaseAdmin
        .from('glife_immutable_security_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(25);

      if (error) {
        return NextResponse.json({ error: `ข้อผิดพลาดฐานข้อมูล: ${error.message}` }, { status: 500 });
      }

      const unlocked = (logs || []).map((row) => ({
        ...row,
        decrypted_vault: row.encrypted_vault_data ? decryptFromVault(row.encrypted_vault_data, passcode) : null,
      }));

      return NextResponse.json({ ok: true, logs: unlocked });
    }

    // 2. AI ผู้พิทักษ์สแกนช่องโหว่ความปลอดภัย
    if (action === 'ai-audit') {
      const { data: recentLogs } = await supabaseAdmin
        .from('glife_immutable_security_log')
        .select('staff_or_actor, menu_visited, action_category, threat_level, attacker_ip, created_at')
        .order('created_at', { ascending: false })
        .limit(20);

      const auditPrompt = `คุณคือ AI ผู้พิทักษ์ความปลอดภัยไซเบอร์ของระบบ G-LIFE Global Healthcare จงวิเคราะห์บันทึกการใช้งานล่าสุด 20 รายการนี้ แล้วรายงานให้ "พี่ก้อง" และ "พี่ญาสิณี" ทราบเป็นภาษาไทยที่ชัดเจน กระชับ ว่า: 1) มีความพยายามเจาะระบบหรือพฤติกรรมน่าสงสัยหรือไม่ 2) พบช่องโหว่หรือจุดเสี่ยงใดบ้าง 3) คำแนะนำในการป้องกันเพิ่มเติม บันทึก: ${JSON.stringify(recentLogs || [])}`;

      const aiRes = await generateGlifeAiReply({
        prompt: auditPrompt,
        rawMessage: 'สแกนช่องโหว่ความปลอดภัยระบบ G-LIFE',
        preferredProvider: 'auto',
        enableAutoLearn: false,
      });

      return NextResponse.json({ ok: true, report: aiRes.reply, provider: aiRes.provider });
    }

    // 3. บันทึกการเปิดเข้าชมเมนูและโมดูลพร้อมพิกัด 6 ทวีป
    if (action === 'track-menu') {
      const menuName = String(body.menuName || 'HOME');
      const moduleName = String(body.moduleName || 'MAIN_PAGE');
      const actor = String(body.actorRef || 'GUEST_USER');
      const geo6List = Array.isArray(body.geoSources) ? body.geoSources : [];

      const slot = (i: number) => {
        const it = geo6List[i];
        if (!it) return 'NO_DATA';
        if (!it.ok) return `ERR:${it.error || 'N/A'}`;
        return `${it.lat},${it.lng} (${[it.city, it.country].filter(Boolean).join(',')})`;
      };

      const encryptedVisit = encryptForVault(
        JSON.stringify({ actor, menu: menuName, module: moduleName, ip, agent, time: new Date().toISOString() })
      );

      await supabaseAdmin.from('glife_immutable_security_log').insert({
        staff_or_actor: actor,
        menu_visited: `${menuName} [โมดูล: ${moduleName}]`,
        action_category: 'MENU_AND_MODULE_ACCESS',
        threat_level: 'NORMAL',
        attacker_ip: ip,
        attacker_agent: agent,
        target_table: moduleName,
        encrypted_vault_data: encryptedVisit,
        ai_response_snapshot: '[ENCRYPTED_ACTIVITY_LOG]',
        gps_1_satellite: slot(0),
        gps_2_network: slot(1),
        gps_3_eu_france: slot(2),
        gps_4_ru_eurasia: slot(3),
        gps_5_us_global: slot(4),
        gps_6_apac_global: slot(5),
      });

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown security action' }, { status: 404 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Security Server Error' }, { status: 500 });
  }
}
