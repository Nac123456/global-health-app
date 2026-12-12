import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault, decryptFromVault } from '@/lib/glife-vault';

export async function GET(req: NextRequest) {
  try {
    const lang = req.nextUrl.searchParams.get('languageCode') || '';
    const region = req.nextUrl.searchParams.get('countryRegion') || '';

    let query = supabaseAdmin
      .from('glife_module_ai_lessons')
      .select('id, staff_id, language_code, country_region, topic_keywords, question_pattern, encrypted_standard_answer, is_verified, created_at')
      .order('created_at', { ascending: false })
      .limit(30);

    if (lang.trim()) query = query.eq('language_code', lang.trim());
    if (region.trim()) query = query.eq('country_region', region.trim());

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const lessons = (data || []).map((row) => {
      let standardAnswer = '';
      try {
        standardAnswer = decryptFromVault(row.encrypted_standard_answer);
      } catch {
        standardAnswer = '[เข้ารหัส AES-256]';
      }
      return {
        id: row.id,
        staffId: row.staff_id,
        languageCode: row.language_code,
        countryRegion: row.country_region,
        topicKeywords: row.topic_keywords,
        questionPattern: row.question_pattern,
        standardAnswer,
        isVerified: row.is_verified,
        createdAt: row.created_at,
      };
    });

    return NextResponse.json({ ok: true, lessons });
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const staffCode = String(body.staffCode || 'STAFF-001').trim();
    const languageCode = String(body.languageCode || 'th').trim();
    const countryRegion = String(body.countryRegion || 'GLOBAL').trim();
    const topicKeywords = String(body.topicKeywords || '').trim();
    const questionPattern = String(body.questionPattern || '').trim();
    const standardAnswer = String(body.standardAnswer || '').trim();

    if (!topicKeywords || !questionPattern || !standardAnswer) {
      return NextResponse.json(
        { error: 'กรุณากรอกคีย์เวิร์ด รูปแบบคำถาม และคำตอบมาตรฐานให้ครบค่ะ' },
        { status: 400 }
      );
    }

    const { data: staffRow } = await supabaseAdmin
      .from('glife_staff_directory')
      .select('id')
      .eq('staff_code', staffCode)
      .maybeSingle();

    const { data: inserted, error } = await supabaseAdmin
      .from('glife_module_ai_lessons')
      .insert({
        staff_id: staffRow?.id || null,
        language_code: languageCode,
        country_region: countryRegion,
        topic_keywords: topicKeywords,
        question_pattern: questionPattern,
        encrypted_standard_answer: encryptForVault(standardAnswer),
        is_verified: true,
      })
      .select('id, staff_id, language_code, country_region, topic_keywords, question_pattern, created_at')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({
      ok: true,
      message: 'บันทึกบทเรียนสอนสมอง AI เข้ารหัสลงตาราง glife_module_ai_lessons เรียบร้อยแล้วค่ะ',
      lesson: {
        ...inserted,
        standardAnswer,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
