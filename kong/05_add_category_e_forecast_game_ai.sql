-- ============================================================
-- G-LIFE Schema Expansion - Category E (6 Tables)
-- Continuous Health Forecasting, Game Board/Tiles/States, Redemptions, Streaks, AI Routing
-- ============================================================

CREATE TABLE IF NOT EXISTS public.glife_continuous_health_forecasts (
    id bigserial PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES public.glife_users(id) ON DELETE CASCADE,
    forecast_anchor_at timestamptz NOT NULL DEFAULT now(),
    horizon_days integer NOT NULL DEFAULT 30,
    risk_score numeric(5,2) NOT NULL DEFAULT 0.00,
    risk_level varchar(24) NOT NULL DEFAULT 'LOW',
    projected_trajectory jsonb NOT NULL DEFAULT '[]'::jsonb,
    recommended_actions text,
    ai_model_source varchar(100) DEFAULT 'G-LIFE_AI_ORACLE',
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_game_boards_tiles (
    id bigserial PRIMARY KEY,
    board_code varchar(64) NOT NULL DEFAULT 'GLIFE_MAIN_BOARD',
    tile_index integer NOT NULL,
    tile_title varchar(160) NOT NULL,
    tile_category varchar(64) NOT NULL DEFAULT 'LIFE_STEP',
    future_day_offset integer NOT NULL DEFAULT 1,
    coin_delta numeric(14,2) NOT NULL DEFAULT 0.00,
    health_effect_summary text,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (board_code, tile_index)
);

CREATE TABLE IF NOT EXISTS public.glife_game_player_states (
    id bigserial PRIMARY KEY,
    user_id uuid NOT NULL UNIQUE REFERENCES public.glife_users(id) ON DELETE CASCADE,
    board_code varchar(64) NOT NULL DEFAULT 'GLIFE_MAIN_BOARD',
    current_tile_index integer NOT NULL DEFAULT 0,
    projected_future_tile_index integer NOT NULL DEFAULT 0,
    avatar_style varchar(64) DEFAULT 'CARTOON_COMPANION',
    visibility_clarity_percent numeric(5,2) NOT NULL DEFAULT 100.00,
    last_played_at timestamptz,
    recorded_gps text,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_game_coin_redemptions (
    id bigserial PRIMARY KEY,
    redemption_no varchar(64) NOT NULL UNIQUE,
    user_id uuid NOT NULL REFERENCES public.glife_users(id) ON DELETE CASCADE,
    redemption_category varchar(64) NOT NULL, -- MEDICINE / HERB / PARTNER_CORP / IOT_DEVICE
    target_item_code varchar(100),
    coins_spent numeric(14,2) NOT NULL DEFAULT 0.00,
    status varchar(32) NOT NULL DEFAULT 'COMPLETED',
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_engagement_streaks (
    id bigserial PRIMARY KEY,
    user_id uuid NOT NULL UNIQUE REFERENCES public.glife_users(id) ON DELETE CASCADE,
    current_streak_days integer NOT NULL DEFAULT 0,
    longest_streak_days integer NOT NULL DEFAULT 0,
    last_active_date date,
    adherence_rate_percent numeric(5,2) NOT NULL DEFAULT 0.00,
    recorded_gps text,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_ai_department_routing (
    id bigserial PRIMARY KEY,
    department_code varchar(64) NOT NULL UNIQUE,
    department_name varchar(160) NOT NULL,
    ai_line_name varchar(128) NOT NULL,
    proactive_prompt_rules text,
    supports_camera_upload boolean NOT NULL DEFAULT true,
    supports_record_attach boolean NOT NULL DEFAULT true,
    supports_imaging_attach boolean NOT NULL DEFAULT true,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_glife_forecasts_user_anchor
    ON public.glife_continuous_health_forecasts (user_id, forecast_anchor_at DESC);

CREATE INDEX IF NOT EXISTS idx_glife_redemptions_user_created
    ON public.glife_game_coin_redemptions (user_id, created_at DESC);