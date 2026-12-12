import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'send');
    const targetContact = String(body.targetContact || '').trim();
    const purpose = String(body.purpose || 'REGISTER');

    if (!targetContact) {
      return NextResponse.json({ error: 'กรุณาระบุเบอร์โทรศัพท์มือถือหรืออีเมลค่ะ' }, { status: 400 });
    }

    if (action === 'send') {
      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      await supabaseAdmin.from('glife_otp_verifications').insert({
        target_contact: targetContact,
        channel: targetContact.includes('@') ? 'EMAIL_OTP' : 'MOBILE_SMS_OTP',
        otp_code: otpCode,
        purpose,
        expires_at: expiresAt,
      });

      return NextResponse.json({
        ok: true,
        message: `ส่งรหัส OTP ไปที่ ${targetContact} เรียบร้อยแล้วค่ะ`,
        demoOtp: otpCode, // แสดงรหัสทดสอบบนหน้าจอเพื่อให้กดทดสอบได้ทันที
      });
    }

    if (action === 'verify') {
      const code = String(body.otpCode || '').trim();
      const { data: rows } = await supabaseAdmin
        .from('glife_otp_verifications')
        .select('*')
        .eq('target_contact', targetContact)
        .eq('otp_code', code)
        .eq('is_used', false)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1);

      if (!rows || rows.length === 0) {
        return NextResponse.json({ error: '❌ รหัส OTP ไม่ถูกต้องหรือหมดอายุแล้วค่ะ' }, { status: 400 });
      }

      await supabaseAdmin.from('glife_otp_verifications').update({ is_used: true }).eq('id', rows[0].id);
      return NextResponse.json({ ok: true, verified: true });
    }

    return NextResponse.json({ error: 'Invalid OTP action' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
