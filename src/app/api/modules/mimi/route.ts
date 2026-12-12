import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { generateGlifeAiReply } from '@/lib/glife-ai-router';
import { encryptForVault } from '@/lib/glife-vault';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const message = String(body.message || '').trim();
    const userId = body.userId || null;
    const staffCode = String(body.staffCode || 'STAFF-001');
    const relationRole = String(body.relationRole || 'friend');
    const preferredProvider = String(body.preferredProvider || 'auto');

    const { data: staffRow } = await supabaseAdmin
      .from('glife_staff_directory')
      .select('id')
      .eq('staff_code', staffCode)
      .maybeSingle();

    const prompt = `คุณคือ "มีมี่" ผู้ช่วยดูแลสุขภาพและ${relationRole}ของแพลตฟอร์ม G-LIFE (เพศหญิง ลงท้าย ค่ะ/นะคะ เสมอ) ตอบกลับอย่างอบอุ่นและรวดเร็ว ข้อความ: "${message}"`;

    const aiRes = await generateGlifeAiReply({ prompt, rawMessage: message, preferredProvider, enableAutoLearn: true });

    await supabaseAdmin.from('glife_module_mimi_chats').insert({
      user_id: userId,
      staff_id: staffRow?.id || null,
      relation_role: relationRole,
      encrypted_user_message: encryptForVault(message),
      encrypted_ai_reply: encryptForVault(aiRes.reply),
      ai_provider: aiRes.provider,
      gps_6_snapshot: Array.isArray(body.geoSources) ? body.geoSources : [],
    });

    return NextResponse.json({ ok: true, reply: aiRes.reply, provider: aiRes.provider });
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
