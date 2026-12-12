import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { decryptAtRest } from '@/lib/glife-vault';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const query = String(body.query || '').trim();

    let userQuery = supabaseAdmin
      .from('glife_users')
      .select('id, phone_or_ref, display_name, email, country_name, province_name, created_at')
      .order('created_at', { ascending: false })
      .limit(5);

    if (query) {
      userQuery = supabaseAdmin
        .from('glife_users')
        .select('id, phone_or_ref, display_name, email, country_name, province_name, created_at')
        .or(`phone_or_ref.ilike.%${query}%,email.ilike.%${query}%,display_name.ilike.%${query}%`)
        .limit(5);
    }

    const { data: users, error: uErr } = await userQuery;
    if (uErr) return NextResponse.json({ error: uErr.message }, { status: 500 });
    if (!users || users.length === 0) {
      return NextResponse.json({ ok: true, profiles: [] });
    }

    const profiles = await Promise.all(
      users.map(async (u) => {
        const [{ data: chats }, { data: secLogs }] = await Promise.all([
          supabaseAdmin
            .from('glife_ai_conversations')
            .select('id, user_message, ai_reply, ai_provider, gps_1_satellite, gps_3_eu_france, gps_4_ru_eurasia, created_at')
            .eq('user_id', u.id)
            .order('created_at', { ascending: false })
            .limit(10),
          supabaseAdmin
            .from('glife_immutable_security_log')
            .select('id, menu_visited, action_category, threat_level, attacker_ip, created_at')
            .eq('target_user_id', u.id)
            .order('created_at', { ascending: false })
            .limit(10),
        ]);

        const decryptedChats = (chats || []).map((c) => ({
          ...c,
          user_message: decryptAtRest(c.user_message),
          ai_reply: decryptAtRest(c.ai_reply),
        }));

        return {
          user: u,
          conversations: decryptedChats,
          securityLogs: secLogs || [],
        };
      })
    );

    return NextResponse.json({ ok: true, profiles });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Search failed' }, { status: 500 });
  }
}
