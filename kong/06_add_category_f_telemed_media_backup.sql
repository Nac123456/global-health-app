-- ============================================================
-- G-LIFE Schema Expansion - Category F (6 Tables)
-- Telemedicine, Medical Attachments, Voice/Media, Offline Sync, Backups, Decoy Integrity
-- ============================================================

CREATE TABLE IF NOT EXISTS public.glife_telemedicine_sessions (
    id bigserial PRIMARY KEY,
    session_code varchar(64) NOT NULL UNIQUE,
    patient_user_id uuid NOT NULL REFERENCES public.glife_users(id) ON DELETE CASCADE,
    specialist_staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE SET NULL,
    specialist_role varchar(64) NOT NULL DEFAULT 'DOCTOR', -- DOCTOR / PSYCHIATRIST / NURSE / MIMI_AI
    channel_type varchar(40) NOT NULL DEFAULT 'VIDEO_CALL', -- VIDEO_CALL / VOICE_CALL / CHAT
    session_status varchar(32) NOT NULL DEFAULT 'SCHEDULED',
    started_at timestamptz,
    closed_at timestamptz,
    worked_minutes integer NOT NULL DEFAULT 0,
    clinical_summary_encrypted text,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_medical_attachments (
    id bigserial PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES public.glife_users(id) ON DELETE CASCADE,
    telemedicine_session_id bigint REFERENCES public.glife_telemedicine_sessions(id) ON DELETE SET NULL,
    attachment_category varchar(64) NOT NULL, -- CAMERA_PHOTO / MEDICAL_HISTORY / LAB_REPORT / IMAGING_FILM
    file_name varchar(255) NOT NULL,
    storage_path text NOT NULL,
    mime_type varchar(100),
    file_size_bytes bigint DEFAULT 0,
    encrypted_metadata text,
    recorded_gps text,
    uploaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_voice_media_sessions (
    id bigserial PRIMARY KEY,
    user_id uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    session_ref varchar(100) NOT NULL,
    interaction_mode varchar(40) NOT NULL DEFAULT 'VOICE_CHAT', -- VOICE_CHAT / TTS_PLAYBACK / LIPSYNC_AVATAR
    language_code varchar(16) NOT NULL DEFAULT 'th',
    voice_profile varchar(64) DEFAULT 'MIMI_WARM_FEMALE',
    duration_seconds integer NOT NULL DEFAULT 0,
    transcript_encrypted text,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_offline_sync_queue (
    id bigserial PRIMARY KEY,
    client_batch_uuid uuid NOT NULL DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    target_table varchar(100) NOT NULL,
    payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    offline_recorded_at timestamptz NOT NULL,
    synced_at timestamptz,
    sync_status varchar(32) NOT NULL DEFAULT 'QUEUED', -- QUEUED / SYNCED / FAILED
    error_message text,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_backup_snapshots_log (
    id bigserial PRIMARY KEY,
    snapshot_code varchar(100) NOT NULL UNIQUE,
    backup_scope varchar(64) NOT NULL DEFAULT 'FULL_GLIFE_SCHEMA',
    table_count_snapshot integer NOT NULL DEFAULT 60,
    storage_location text NOT NULL,
    checksum_sha256 text,
    created_by_user_id uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_decoy_integrity_registry (
    id bigserial PRIMARY KEY,
    target_table varchar(100) NOT NULL,
    record_ref text NOT NULL,
    decoy_token varchar(128) NOT NULL,
    decoy_theme varchar(64) NOT NULL DEFAULT 'CARTOON_GUARD',
    integrity_hash text NOT NULL,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_glife_telemed_patient_created
    ON public.glife_telemedicine_sessions (patient_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_glife_attachments_user_uploaded
    ON public.glife_medical_attachments (user_id, uploaded_at DESC);

CREATE INDEX IF NOT EXISTS idx_glife_offline_queue_status
    ON public.glife_offline_sync_queue (sync_status, offline_recorded_at);