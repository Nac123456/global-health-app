import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault } from '@/lib/glife-vault';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const displayName = String(body.displayName || '').trim();
    const contactRef = String(body.contactRef || '').trim();
    const userGender = String(body.userGender || 'male').trim();
    const relationRole = String(body.relationRole || 'friend').trim();
    const biometric = body.biometric || {};

    if (!displayName || !contactRef) {
      return NextResponse.json({ error: 'กรุณากรอกชื่อเล่นและเบอร์มือถือหรืออีเมลค่ะ' }, { status: 400 });
    }

    const isEmail = contactRef.includes('@');
    const { data: existing } = await supabaseAdmin
      .from('glife_users')
      .select('*')
      .or(`phone_or_ref.eq.${contactRef},email.eq.${contactRef}`)
      .limit(1);

    let userRecord = existing?.[0] || null;

    if (userRecord) {
      const { data: updated, error: uErr } = await supabaseAdmin
        .from('glife_users')
        .update({
          display_name: displayName,
          email: isEmail ? contactRef : userRecord.email,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userRecord.id)
        .select()
        .single();
      if (uErr) return NextResponse.json({ error: uErr.message }, { status: 500 });
      userRecord = updated;
    } else {
      const { data: inserted, error: iErr } = await supabaseAdmin
        .from('glife_users')
        .insert({
          phone_or_ref: contactRef,
          display_name: displayName,
          email: isEmail ? contactRef : null,
          is_phone_verified: true,
        })
        .select()
        .single();
      if (iErr) return NextResponse.json({ error: iErr.message }, { status: 500 });
      userRecord = inserted;
    }

    // บันทึกข้อมูลอัตลักษณ์มือถือแยกอีกตาราง (ล็อกไว้รอปลดล็อก is_unlocked = false)
    const deviceFp = String(biometric.fingerprint || `DEV_${Date.now()}`);
    const encryptedBio = encryptForVault(
      JSON.stringify({
        userId: userRecord.id,
        displayName,
        contactRef,
        biometric,
        capturedAt: new Date().toISOString(),
      })
    );

    await supabaseAdmin.from('glife_user_biometrics').upsert(
      {
        user_id: userRecord.id,
        device_fingerprint: deviceFp,
        platform_info: String(biometric.platform || 'Unknown'),
        user_agent: String(biometric.userAgent || req.headers.get('user-agent') || ''),
        timezone_name: String(biometric.timezone || 'Asia/Bangkok'),
        screen_resolution: String(biometric.screen || ''),
        biometric_hardware_ready: Boolean(biometric.hardwareReady),
        is_unlocked: false,
        encrypted_identity_blob: encryptedBio,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    return NextResponse.json({
      ok: true,
      user: {
        id: userRecord.id,
        displayName: userRecord.display_name,
        contactRef: userRecord.phone_or_ref,
        userGender,
        relationRole,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'สมัครสมาชิกไม่สำเร็จ' }, { status: 500 });
  }
}
