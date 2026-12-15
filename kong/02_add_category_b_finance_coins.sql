-- ============================================================
-- G-LIFE Schema Expansion - Category B (7 Tables)
-- Coins, Rewards, Revenue Share Splits, Disbursements, POS/Stock/Ledger
-- ============================================================

CREATE TABLE IF NOT EXISTS public.glife_coin_exchange_rates (
    id bigserial PRIMARY KEY,
    coin_code varchar(32) NOT NULL DEFAULT 'GLIFE_COIN',
    fiat_currency varchar(16) NOT NULL DEFAULT 'THB',
    coin_per_fiat numeric(14,6) NOT NULL DEFAULT 1.000000,
    fiat_per_coin numeric(14,6) NOT NULL DEFAULT 1.000000,
    effective_from timestamptz NOT NULL DEFAULT now(),
    effective_to timestamptz,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_coin_reward_rules (
    id bigserial PRIMARY KEY,
    rule_code varchar(64) NOT NULL UNIQUE,
    rule_name varchar(160) NOT NULL,
    trigger_event varchar(100) NOT NULL,
    reward_coins numeric(14,2) NOT NULL DEFAULT 0.00,
    daily_cap_coins numeric(14,2),
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_revenue_share_splits (
    id bigserial PRIMARY KEY,
    split_code varchar(64) NOT NULL,
    category_scope varchar(64) NOT NULL, -- COIN / IOT_DEVICE / PHARMA / SERVICE / GENERAL
    recipient_role_or_party varchar(128) NOT NULL,
    recipient_user_id uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    share_percent numeric(6,2) NOT NULL DEFAULT 0.00,
    notes text,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_disbursement_requests (
    id bigserial PRIMARY KEY,
    request_no varchar(64) NOT NULL UNIQUE,
    requester_user_id uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    requester_staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE SET NULL,
    amount_fiat numeric(14,2) NOT NULL DEFAULT 0.00,
    amount_coins numeric(14,2) NOT NULL DEFAULT 0.00,
    currency_code varchar(16) NOT NULL DEFAULT 'THB',
    purpose text NOT NULL,
    status varchar(32) NOT NULL DEFAULT 'PENDING_APPROVAL',
    supervisor_approval_count integer NOT NULL DEFAULT 0,
    primary_cosign_done boolean NOT NULL DEFAULT false,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_inventory_items (
    id bigserial PRIMARY KEY,
    sku_code varchar(64) NOT NULL UNIQUE,
    item_name varchar(200) NOT NULL,
    item_category varchar(64) NOT NULL DEFAULT 'GENERAL',
    unit_label varchar(32) NOT NULL DEFAULT 'unit',
    unit_cost numeric(14,2) NOT NULL DEFAULT 0.00,
    unit_price numeric(14,2) NOT NULL DEFAULT 0.00,
    stock_qty numeric(14,2) NOT NULL DEFAULT 0.00,
    reorder_level numeric(14,2) NOT NULL DEFAULT 0.00,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_pos_sales_orders (
    id bigserial PRIMARY KEY,
    order_no varchar(64) NOT NULL UNIQUE,
    customer_user_id uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    cashier_staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE SET NULL,
    subtotal_fiat numeric(14,2) NOT NULL DEFAULT 0.00,
    discount_fiat numeric(14,2) NOT NULL DEFAULT 0.00,
    total_fiat numeric(14,2) NOT NULL DEFAULT 0.00,
    coins_used numeric(14,2) NOT NULL DEFAULT 0.00,
    payment_status varchar(32) NOT NULL DEFAULT 'PAID',
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_accounting_ledger_entries (
    id bigserial PRIMARY KEY,
    entry_no varchar(64) NOT NULL UNIQUE,
    entry_date date NOT NULL DEFAULT CURRENT_DATE,
    account_code varchar(64) NOT NULL,
    account_name varchar(160) NOT NULL,
    debit_amount numeric(14,2) NOT NULL DEFAULT 0.00,
    credit_amount numeric(14,2) NOT NULL DEFAULT 0.00,
    currency_code varchar(16) NOT NULL DEFAULT 'THB',
    reference_table varchar(100),
    reference_id text,
    approval_status varchar(32) NOT NULL DEFAULT 'PENDING',
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_glife_disbursement_status
    ON public.glife_disbursement_requests (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_glife_pos_orders_created
    ON public.glife_pos_sales_orders (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_glife_ledger_date_account
    ON public.glife_accounting_ledger_entries (entry_date DESC, account_code);