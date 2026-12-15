-- ============================================================
-- G-LIFE Seed Initial Coin Exchange Rate - 13
-- ============================================================

INSERT INTO public.glife_coin_exchange_rates (
    coin_code,
    fiat_currency,
    coin_per_fiat,
    fiat_per_coin,
    effective_from,
    is_active,
    recorded_gps
)
SELECT
    'GLIFE_COIN',
    'THB',
    1.0000,
    1.0000,
    now(),
    true,
    '15.228600, 104.856400'
WHERE NOT EXISTS (
    SELECT 1
    FROM public.glife_coin_exchange_rates
    WHERE coin_code = 'GLIFE_COIN'
      AND fiat_currency = 'THB'
      AND is_active = true
);
