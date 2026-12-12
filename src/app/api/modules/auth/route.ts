import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault, decryptAtRest } from '@/lib/glife-vault';

function hashSecret(val: string): string {
  const salt = process.env.PII_ENCRYPTION_KEY || 'GLIFE_SALT_2026';
  return crypto.createHash('sha256').update(`${salt}:${val.trim().toLowerCase()}`).digest('hex');
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const mode = String(body.mode || 'register'); // register, login, edit, recover_phone, lookup
    const staffCode = String(body.staffCode || 'STAFF-001');

    const { data: staffRow } = await supabaseAdmin
      .from('glife_staff_directory')
      .select('id')
      .eq('staff_code', staffCode)
      .maybeSingle();

    // 1. เข้าสู่ระบบสำหรับคนเคยสมัครแล้ว (ใช้เบอร์/อีเมล + รหัสผ่าน หรือ OTP)
    if (mode === 'login') {
      const loginId = String(body.loginId || '').trim();
      const password = String(body.password || '').trim();
      const viaOtp = Boolean(body.viaOtp);

      if (!loginId) return NextResponse.json({ error: 'กรุณากรอกเบอร์มือถือหรืออีเมลค่ะ' }, { status: 400 });

      const { data: rows } = await supabaseAdmin
        .from('glife_users')
        .select('*')
        .or(`phone_or_ref.eq.${loginId},email.eq.${loginId.toLowerCase()}`)
        .limit(1);

      const u = rows?.[0];
      if (!u) {
        return NextResponse.json({ error: '❌ ไม่พบบัญชีนี้ในระบบ กรุณากดแท็บ "สมัครสมาชิกใหม่" ค่ะ' }, { status: 404 });
      }

      if (!viaOtp) {
        if (!password) return NextResponse.json({ error: 'กรุณากรอกรหัสผ่าน หรือเลือกยืนยันด้วย OTP ค่ะ' }, { status: 400 });
        if (u.password_hash && u.password_hash !== hashSecret(password)) {
          return NextResponse.json({ error: '❌ รหัสผ่านไม่ถูกต้องค่ะ กรุณาลองใหม่หรือใช้ OTP เข้าสู่ระบบ' }, { status: 401 });
        }
      }

      return NextResponse.json({
        ok: true,
        user: {
          id: u.id,
          displayName: u.display_name || 'ผู้ใช้งาน G-LIFE',
          contactRef: u.phone_or_ref,
          email: u.email,
          userGender: u.user_gender || 'male',
          relationRole: u.relation_role || 'friend',
          staffCode,
        },
      });
    }

    // 2. ดึงโปรไฟล์เดิมมาแสดงในหน้าแก้ไขข้อมูล (ถอดรหัสอัตโนมัติ)
    if (mode === 'lookup') {
      const query = String(body.query || '').trim();
      const { data: rows } = await supabaseAdmin
        .from('glife_users')
        .select('*')
        .or(`id.eq.${query},phone_or_ref.eq.${query},email.eq.${query}`)
        .limit(1);

      const u = rows?.[0];
      if (!u) return NextResponse.json({ error: 'ไม่พบข้อมูลบัญชีนี้ในระบบค่ะ' }, { status: 404 });

      return NextResponse.json({
        ok: true,
        profile: {
          id: u.id,
          displayName: u.display_name || '',
          fullNameLocal: decryptAtRest(u.encrypted_full_name_local),
          fullNameEn: decryptAtRest(u.encrypted_full_name_en),
          nationalId: decryptAtRest(u.encrypted_national_id),
          passportNo: decryptAtRest(u.encrypted_passport_no),
          birthDate: u.birth_date || '',
          bloodGroup: u.blood_group || '',
          nationality: u.nationality || 'TH',
          countryCode: u.country_code || 'TH',
          address: decryptAtRest(u.encrypted_address),
          emergencyContact: decryptAtRest(u.encrypted_emergency_contact),
          phone: u.phone_or_ref || '',
          email: u.email || '',
          userGender: u.user_gender || 'male',
          relationRole: u.relation_role || 'friend',
        },
      });
    }

    // 3. กู้คืนบัญชีเมื่อมือถือหาย / เปลี่ยนเบอร์ใหม่ด้วยอีเมล
    if (mode === 'recover_phone') {
      const email = String(body.email || '').trim().toLowerCase();
      const newPhone = String(body.newPhone || '').trim();
      const { data: rows } = await supabaseAdmin.from('glife_users').select('*').eq('email', email).limit(1);
      const targetUser = rows?.[0];
      if (!targetUser) return NextResponse.json({ error: 'ไม่พบบัญชีที่ผูกกับอีเมลนี้ค่ะ' }, { status: 404 });

      const { data: updated, error } = await supabaseAdmin
        .from('glife_users')
        .update({ phone_or_ref: newPhone, is_phone_verified: true, updated_at: new Date().toISOString() })
        .eq('id', targetUser.id)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({
        ok: true,
        user: { id: updated.id, displayName: updated.display_name, contactRef: updated.phone_or_ref, email: updated.email, userGender: updated.user_gender || 'male', relationRole: updated.relation_role || 'friend', staffCode },
      });
    }

        // 3.5 ศูนย์กู้คืนและเปลี่ยน เบอร์ / อีเมล / รหัสผ่าน เมื่อเข้าสู่ระบบไม่ได้
    if (mode === 'reset_credentials') {
      const verifyType = String(body.verifyType || 'email'); // 'email' | 'phone' | 'id_card'
      const verifyValue = String(body.verifyValue || '').trim();
      const birthDateCheck = String(body.birthDate || '').trim();
      const newPhone = String(body.newPhone || '').trim();
      const newEmail = String(body.newEmail || '').trim().toLowerCase();
      const newPassword = String(body.newPassword || '').trim();

      let targetUser = null;

      if (verifyType === 'email') {
        const { data } = await supabaseAdmin.from('glife_users').select('*').eq('email', verifyValue.toLowerCase()).limit(1);
        targetUser = data?.[0] || null;
      } else if (verifyType === 'phone') {
        const { data } = await supabaseAdmin.from('glife_users').select('*').eq('phone_or_ref', verifyValue).limit(1);
        targetUser = data?.[0] || null;
      } else if (verifyType === 'id_card') {
        const idHash = hashSecret(verifyValue);
        const { data } = await supabaseAdmin.from('glife_users').select('*').eq('identity_hash', idHash).limit(1);
        const candidate = data?.[0] || null;
        if (candidate && (!candidate.birth_date || candidate.birth_date === birthDateCheck)) {
          targetUser = candidate;
        }
      }

      if (!targetUser) {
        return NextResponse.json({ error: '❌ ไม่พบข้อมูลบัญชีที่ตรงกัน กรุณาตรวจสอบข้อมูลยืนยันตัวตนอีกครั้งค่ะ' }, { status: 404 });
      }

      const updateFields: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (newPhone) {
        updateFields.phone_or_ref = newPhone;
        updateFields.is_phone_verified = true;
      }
      if (newEmail) {
        updateFields.email = newEmail;
        updateFields.is_email_verified = true;
      }
      if (newPassword) {
        updateFields.password_hash = hashSecret(newPassword);
      }

      const { data: updated, error } = await supabaseAdmin
        .from('glife_users')
        .update(updateFields)
        .eq('id', targetUser.id)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      return NextResponse.json({
        ok: true,
        user: {
          id: updated.id,
          displayName: updated.display_name || 'ผู้ใช้งาน G-LIFE',
          contactRef: updated.phone_or_ref,
          email: updated.email,
          userGender: updated.user_gender || 'male',
          relationRole: updated.relation_role || 'friend',
          staffCode,
        },
      });
    }

    // 4. สมัครสมาชิกใหม่ (register) หรือ แก้ไขโปรไฟล์ (edit)
    const userId = String(body.userId || '').trim();
    const displayName = String(body.displayName || '').trim();
    const fullNameLocal = String(body.fullNameLocal || displayName).trim();
    const fullNameEn = String(body.fullNameEn || '').trim();
    const nationalId = String(body.nationalId || '').trim();
    const passportNo = String(body.passportNo || '').trim();
    const password = String(body.password || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim().toLowerCase();

    if (!displayName || (!phone && !email)) {
      return NextResponse.json({ error: 'กรุณากรอกชื่อและเบอร์มือถือหรืออีเมลค่ะ' }, { status: 400 });
    }

    const idKey = nationalId || passportNo;
    const identityHash = idKey ? hashSecret(idKey) : null;

    // ตรวจสอบการสมัครซ้ำสำหรับโหมด register
    if (mode === 'register') {
      const checks: string[] = [];
      if (phone) checks.push(`phone_or_ref.eq.${phone}`);
      if (email) checks.push(`email.eq.${email}`);
      if (identityHash) checks.push(`identity_hash.eq.${identityHash}`);

      if (checks.length > 0) {
        const { data: dupUsers } = await supabaseAdmin.from('glife_users').select('id, display_name').or(checks.join(',')).limit(1);
        if (dupUsers && dupUsers.length > 0) {
          return NextResponse.json(
            { error: `⚠️ บัญชีนี้ (เบอร์โทร / อีเมล / เลขบัตร) เคยลงทะเบียนไว้แล้วในชื่อ "${dupUsers[0].display_name || 'สมาชิก'}" กรุณากดแท็บ "เข้าสู่ระบบ" เพื่อเข้าใช้งานและแก้ไขข้อมูลแทนค่ะ` },
            { status: 409 }
          );
        }
      }
    }

    const primaryRef = phone || email;
    const payloadToSave: Record<string, unknown> = {
      phone_or_ref: primaryRef,
      display_name: displayName,
      email: email || null,
      encrypted_full_name_local: fullNameLocal ? encryptForVault(fullNameLocal) : null,
      encrypted_full_name_en: fullNameEn ? encryptForVault(fullNameEn) : null,
      encrypted_national_id: nationalId ? encryptForVault(nationalId) : null,
      encrypted_passport_no: passportNo ? encryptForVault(passportNo) : null,
      birth_date: String(body.birthDate || '').trim() || null,
      blood_group: String(body.bloodGroup || '').trim() || null,
      nationality: String(body.nationality || 'TH').trim().toUpperCase(),
      country_code: String(body.countryCode || 'TH').trim().toUpperCase(),
      encrypted_address: body.address ? encryptForVault(String(body.address).trim()) : null,
      encrypted_emergency_contact: body.emergencyContact ? encryptForVault(String(body.emergencyContact).trim()) : null,
      user_gender: String(body.userGender || 'male'),
      relation_role: String(body.relationRole || 'friend'),
      is_phone_verified: Boolean(phone),
      is_email_verified: Boolean(email),
      updated_at: new Date().toISOString(),
    };

    if (identityHash) payloadToSave.identity_hash = identityHash;
    if (password) payloadToSave.password_hash = hashSecret(password);

    let savedUser;
    if (mode === 'edit' && userId) {
      const { data: upd, error } = await supabaseAdmin.from('glife_users').update(payloadToSave).eq('id', userId).select().single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      savedUser = upd;
    } else {
      const { data: ins, error } = await supabaseAdmin.from('glife_users').insert(payloadToSave).select().single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      savedUser = ins;
    }

    return NextResponse.json({
      ok: true,
      user: {
        id: savedUser.id,
        displayName: savedUser.display_name,
        contactRef: savedUser.phone_or_ref,
        email: savedUser.email,
        userGender: savedUser.user_gender || 'male',
        relationRole: savedUser.relation_role || 'friend',
        staffCode,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

