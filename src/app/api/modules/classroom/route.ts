import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const staffCode = String(body.staffCode || 'STAFF-001');
    const topicKeywords = String(body.topicKeywords || '').trim();
    const questionPattern = String(body.questionPattern || '').trim();
    const standardAnswer = String(body.standardAnswer || '').trim();

    if (!questionPattern || !standardAnswer) {
      return NextResponse.json({ error: 'กรุณากรอกคำถามและคำตอบให้ครบค่ะ' }, { status: 400 });
    }

    const { data: staffRow } = await supabaseAdmin
      .from('glife_staff_directory')
      .select('id')
      .eq('staff_code', staffCode)
      .maybeSingle();

    await supabaseAdmin.from('glife_module_ai_lessons').insert({
      staff_id: staffRow?.id || null,
      language_code: String(body.languageCode || 'th').toLowerCase(),
      country_region: String(body.countryRegion || 'GLOBAL').toUpperCase(),
      topic_keywords: topicKeywords || questionPattern.slice(0, 80),
      question_pattern: questionPattern,
      encrypted_standard_answer: encryptForVault(standardAnswer),
      is_verified: true,
    });

    return NextResponse.json({ ok: true, message: '🎓 บันทึกบทเรียนเข้ารหัสเข้าสมอง AI เรียบร้อยแล้วค่ะ' });
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}