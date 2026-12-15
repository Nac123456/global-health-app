import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { encryptForVault, decryptAtRest } from '@/lib/glife-vault';

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId') || '';
  const currency = req.nextUrl.searchParams.get('currency') || 'THB';

  if (!userId) {
    return NextResponse.json({
      ok: true,
      mode: 'local-fallback',
      balance: 150,
      currency,
      coinPerFiat: 1,
      transactions: [],
    });
  }

  try {
    const { data: rateRow } = await supabaseAdmin
      .from('glife_coin_exchange_rates')
      .select('coin_code, fiat_currency, coin_per_fiat, fiat_per_coin')
      .eq('fiat_currency', currency)
      .eq('is_active', true)
      .order('effective_from', { ascending: false })
      .limit(1)
      .maybeSingle();

    let { data: wallet } = await supabaseAdmin
      .from('glife_coin_wallets')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!wallet) {
      const { data: created } = await supabaseAdmin
        .from('glife_coin_wallets')
        .insert({ user_id: userId, coin_balance: 0, local_currency: currency })
        .select()
        .maybeSingle();
      wallet = created;
    }

    const { data: txs } = await supabaseAdmin
      .from('glife_coin_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(25);

    const decryptedTxs = (txs || []).map((t) => ({
      id: t.id,
      txType: t.tx_type,
      coinAmount: Number(t.coin_amount),
      fiatAmount: Number(t.fiat_amount || 0),
      fiatCurrency: t.fiat_currency || currency,
      detail: decryptAtRest(t.encrypted_tx_detail),
      status: t.approval_status,
      createdAt: t.created_at,
    }));

    return NextResponse.json({
      ok: true,
      mode: 'supabase',
      balance: Number(wallet?.coin_balance ?? 0),
      currency: wallet?.local_currency || currency,
      coinPerFiat: Number(rateRow?.coin_per_fiat ?? 1),
      fiatPerCoin: Number(rateRow?.fiat_per_coin ?? 1),
      transactions: decryptedTxs,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Wallet load error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'transact');
    const userId = String(body.userId || '').trim();
    const staffCode = String(body.staffCode || 'STAFF-001');
    const fiatCurrency = String(body.fiatCurrency || 'THB');

    if (action === 'get_wallet') {
      const fakeUrl = new URL(req.url);
      fakeUrl.searchParams.set('userId', userId);
      fakeUrl.searchParams.set('currency', fiatCurrency);
      return GET(new NextRequest(fakeUrl));
    }

    const txType = String(body.txType || 'TOPUP').toUpperCase();
    const fiatAmount = Math.max(0, Number(body.fiatAmount || 0));
    let coinAmount = Number(body.coinAmount || 0);

    const { data: rateRow } = await supabaseAdmin
      .from('glife_coin_exchange_rates')
      .select('coin_per_fiat, fiat_per_coin')
      .eq('fiat_currency', fiatCurrency)
      .eq('is_active', true)
      .order('effective_from', { ascending: false })
      .limit(1)
      .maybeSingle();

    const coinPerFiat = Number(rateRow?.coin_per_fiat ?? 1);

    if ((txType === 'TOPUP' || txType === 'BANK_TOPUP') && fiatAmount > 0 && coinAmount <= 0) {
      coinAmount = Number((fiatAmount * coinPerFiat).toFixed(2));
    }

    if (coinAmount <= 0) {
      return NextResponse.json(
        { ok: false, error: 'กรุณาระบุจำนวนเงินหรือจำนวนเหรียญให้มากกว่า 0' },
        { status: 400 }
      );
    }

    const bankName = String(body.bankName || '').trim();
    const bankRefNo = String(body.bankRefNo || '').trim();
    const recipientUserId = String(body.recipientUserId || '').trim();
    const detail = String(body.detail || txType);

    if (txType === 'TRANSFER' && (!recipientUserId || recipientUserId === userId)) {
      return NextResponse.json(
        { ok: false, error: 'กรุณาระบุรหัสผู้รับเหรียญที่ถูกต้องและไม่ใช่บัญชีเดียวกับผู้ส่ง' },
        { status: 400 }
      );
    }

    const enrichedJson = JSON.stringify({
      note: detail,
      channel: body.channel || (txType === 'TRANSFER' ? 'P2P_TRANSFER' : fiatAmount > 0 ? 'BANK_APP_TRANSFER' : 'WALLET'),
      bankName: bankName || null,
      bankRefNo: bankRefNo || null,
      fiatAmount,
      fiatCurrency,
      coinPerFiat,
      recipientUserId: recipientUserId || null,
      gps: body.gps || null,
      guard: 'GLIFE_MASTER_VAULT_V1',
      recordedAt: new Date().toISOString(),
    });
    const encryptedDetail = encryptForVault(enrichedJson);

    if (!userId) {
      return NextResponse.json({
        ok: true,
        mode: 'local-fallback',
        coinAmount,
        fiatAmount,
        encryptedDetail,
      });
    }

    const { data: staffRow } = await supabaseAdmin
      .from('glife_staff_directory')
      .select('id')
      .eq('staff_code', staffCode)
      .maybeSingle();

    const { data: existingWallet } = await supabaseAdmin
      .from('glife_coin_wallets')
      .select('coin_balance')
      .eq('user_id', userId)
      .maybeSingle();

    const currentBal = Number(existingWallet?.coin_balance ?? 0);
    const isDebit = txType === 'SPEND' || txType === 'TRANSFER' || txType === 'REDEEM';

    if (isDebit && currentBal < coinAmount) {
      return NextResponse.json(
        { ok: false, error: 'ยอดเหรียญในกระเป๋าไม่เพียงพอสำหรับรายการนี้' },
        { status: 400 }
      );
    }

    const normalizedTxType = txType === 'BANK_TOPUP' ? 'TOPUP' : txType;

    const { data: insertedTx, error: txErr } = await supabaseAdmin
      .from('glife_coin_transactions')
      .insert({
        user_id: userId,
        staff_id: staffRow?.id || null,
        tx_type: normalizedTxType,
        coin_amount: coinAmount,
        fiat_amount: fiatAmount,
        fiat_currency: fiatCurrency,
        encrypted_tx_detail: encryptedDetail,
        approval_status: 'APPROVED',
      })
      .select()
      .maybeSingle();

    if (txErr) {
      return NextResponse.json({ ok: false, error: txErr.message }, { status: 400 });
    }

    if (normalizedTxType === 'TRANSFER' && recipientUserId) {
      const { data: recWallet } = await supabaseAdmin
        .from('glife_coin_wallets')
        .select('id')
        .eq('user_id', recipientUserId)
        .maybeSingle();

      if (!recWallet) {
        await supabaseAdmin
          .from('glife_coin_wallets')
          .insert({ user_id: recipientUserId, coin_balance: 0, local_currency: fiatCurrency });
      }

      const incomingDetail = encryptForVault(
        JSON.stringify({
          note: `รับโอนเหรียญจากบัญชี ${userId} (${detail})`,
          channel: 'P2P_TRANSFER_IN',
          senderUserId: userId,
          recipientUserId,
          fiatCurrency,
          gps: body.gps || null,
          guard: 'GLIFE_MASTER_VAULT_V1',
          recordedAt: new Date().toISOString(),
        })
      );

      await supabaseAdmin.from('glife_coin_transactions').insert({
        user_id: recipientUserId,
        staff_id: staffRow?.id || null,
        tx_type: 'TOPUP',
        coin_amount: coinAmount,
        fiat_amount: 0,
        fiat_currency: fiatCurrency,
        encrypted_tx_detail: incomingDetail,
        approval_status: 'APPROVED',
      });
    }

    const { data: updatedWallet } = await supabaseAdmin
      .from('glife_coin_wallets')
      .select('coin_balance, local_currency')
      .eq('user_id', userId)
      .maybeSingle();

    return NextResponse.json({
      ok: true,
      mode: 'supabase',
      txId: insertedTx?.id,
      coinAmount,
      fiatAmount,
      coinPerFiat,
      newBalance: Number(updatedWallet?.coin_balance ?? currentBal),
      currency: updatedWallet?.local_currency || fiatCurrency,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Wallet transaction error' },
      { status: 500 }
    );
  }
}
