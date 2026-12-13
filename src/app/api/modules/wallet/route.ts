import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault, decryptAtRest } from '@/lib/glife-vault';

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId') || '';
  if (!userId) {
    return NextResponse.json({ ok: true, mode: 'local-fallback', balance: 150, currency: 'THB', transactions: [] });
  }

  try {
    let { data: wallet } = await supabaseAdmin.from('glife_coin_wallets').select('*').eq('user_id', userId).maybeSingle();
    if (!wallet) {
      const { data: created } = await supabaseAdmin
        .from('glife_coin_wallets')
        .insert({ user_id: userId, coin_balance: 150, local_currency: 'THB' })
        .select()
        .maybeSingle();
      wallet = created;
    }

    const { data: txs } = await supabaseAdmin
      .from('glife_coin_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);

    const decryptedTxs = (txs || []).map((t) => ({
      id: t.id,
      txType: t.tx_type,
      coinAmount: Number(t.coin_amount),
      fiatAmount: Number(t.fiat_amount || 0),
      fiatCurrency: t.fiat_currency || 'THB',
      detail: decryptAtRest(t.encrypted_tx_detail),
      status: t.approval_status,
      createdAt: t.created_at,
    }));

    return NextResponse.json({
      ok: true,
      mode: 'supabase',
      balance: Number(wallet?.coin_balance ?? 150),
      currency: wallet?.local_currency || 'THB',
      transactions: decryptedTxs,
    });
  } catch {
    return NextResponse.json({ ok: true, mode: 'local-fallback', balance: 150, currency: 'THB', transactions: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'transact');
    const userId = String(body.userId || '').trim();
    const staffCode = String(body.staffCode || 'STAFF-001');

    if (action === 'get_wallet') {
      const fakeUrl = new URL(req.url);
      fakeUrl.searchParams.set('userId', userId);
      return GET(new NextRequest(fakeUrl));
    }

    const txType = String(body.txType || 'TOPUP');
    const coinAmount = Number(body.coinAmount || 0);
    const fiatAmount = Number(body.fiatAmount || 0);
    const fiatCurrency = String(body.fiatCurrency || 'THB');
    const detail = String(body.detail || txType);

    if (coinAmount <= 0) {
      return NextResponse.json({ ok: false, error: 'จำนวนเหรียญต้องมากกว่า 0 ค่ะ' }, { status: 400 });
    }

    const enrichedJson = JSON.stringify({
      note: detail,
      gps: body.gps || null,
      guard: 'GLIFE_MASTER_VAULT_V1',
      recordedAt: new Date().toISOString(),
    });
    const encryptedDetail = encryptForVault(enrichedJson);

    if (!userId) {
      return NextResponse.json({ ok: true, mode: 'local-fallback', newBalance: 150, encryptedDetail });
    }

    const { data: staffRow } = await supabaseAdmin
      .from('glife_staff_directory')
      .select('id')
      .eq('staff_code', staffCode)
      .maybeSingle();

    const { data: wallet } = await supabaseAdmin.from('glife_coin_wallets').select('*').eq('user_id', userId).maybeSingle();
    const currentBal = Number(wallet?.coin_balance ?? 150);

    if ((txType === 'SPEND' || txType === 'TRANSFER') && currentBal < coinAmount) {
      return NextResponse.json({ ok: false, error: '❌ ยอดเหรียญในกระเป๋าไม่เพียงพอค่ะ' }, { status: 400 });
    }

    const nextBal = txType === 'TOPUP'
      ? Number((currentBal + coinAmount).toFixed(2))
      : Math.max(0, Number((currentBal - coinAmount).toFixed(2)));

    await supabaseAdmin.from('glife_coin_wallets').upsert(
      { user_id: userId, coin_balance: nextBal, local_currency: fiatCurrency, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );

    await supabaseAdmin.from('glife_coin_transactions').insert({
      user_id: userId,
      staff_id: staffRow?.id || null,
      tx_type: txType,
      coin_amount: coinAmount,
      fiat_amount: fiatAmount,
      fiat_currency: fiatCurrency,
      encrypted_tx_detail: encryptedDetail,
      approval_status: 'APPROVED',
    });

    return NextResponse.json({ ok: true, mode: 'supabase', newBalance: nextBal });
  } catch (err: unknown) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Wallet error' }, { status: 500 });
  }
}