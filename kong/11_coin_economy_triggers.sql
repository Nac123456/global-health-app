-- ============================================================
-- G-LIFE Coin Economy Triggers - 11
-- 1. Apply coin_amount delta to glife_coin_wallets on approved/completed transaction
-- 2. Deduct coins_spent from glife_coin_wallets on coin redemption (prevent negative balance)
-- ============================================================

CREATE OR REPLACE FUNCTION public.glife_fn_apply_coin_transaction()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_status text;
    v_delta numeric;
BEGIN
    v_status := upper(coalesce(NEW.approval_status, 'APPROVED'));
    IF v_status IN ('APPROVED', 'COMPLETED', 'POSTED', 'SUCCESS') THEN
        v_delta := coalesce(NEW.coin_amount, 0);

        INSERT INTO public.glife_coin_wallets (user_id, coin_balance, local_currency, updated_at)
        VALUES (NEW.user_id, v_delta, coalesce(nullif(btrim(NEW.fiat_currency), ''), 'THB'), now())
        ON CONFLICT (user_id) DO UPDATE
        SET coin_balance = public.glife_coin_wallets.coin_balance + v_delta,
            updated_at = now();

        IF (SELECT coin_balance FROM public.glife_coin_wallets WHERE user_id = NEW.user_id) < 0 THEN
            RAISE EXCEPTION 'Insufficient coin balance for user %', NEW.user_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_glife_coin_tx_apply_wallet ON public.glife_coin_transactions;
CREATE TRIGGER trg_glife_coin_tx_apply_wallet
    AFTER INSERT OR UPDATE OF coin_amount, approval_status
    ON public.glife_coin_transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.glife_fn_apply_coin_transaction();

CREATE OR REPLACE FUNCTION public.glife_fn_apply_coin_redemption()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_status text;
    v_spent numeric;
    v_current_bal numeric;
BEGIN
    v_status := upper(coalesce(NEW.status, 'PENDING'));
    v_spent := abs(coalesce(NEW.coins_spent, 0));

    IF v_spent > 0 AND v_status IN ('PENDING', 'APPROVED', 'COMPLETED', 'CONFIRMED') THEN
        SELECT coin_balance INTO v_current_bal
        FROM public.glife_coin_wallets
        WHERE user_id = NEW.user_id;

        IF coalesce(v_current_bal, 0) < v_spent THEN
            RAISE EXCEPTION 'Insufficient coin balance (% < %) for redemption %', coalesce(v_current_bal, 0), v_spent, NEW.redemption_no;
        END IF;

        UPDATE public.glife_coin_wallets
        SET coin_balance = coin_balance - v_spent,
            updated_at = now()
        WHERE user_id = NEW.user_id;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_glife_coin_redemption_deduct_wallet ON public.glife_game_coin_redemptions;
CREATE TRIGGER trg_glife_coin_redemption_deduct_wallet
    AFTER INSERT OR UPDATE OF coins_spent, status
    ON public.glife_game_coin_redemptions
    FOR EACH ROW
    EXECUTE FUNCTION public.glife_fn_apply_coin_redemption();
