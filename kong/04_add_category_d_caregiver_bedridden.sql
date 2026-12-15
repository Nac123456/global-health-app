-- ============================================================
-- G-LIFE Schema Expansion - Category D (5 Tables)
-- Caregiver/Proxy Access, Bedridden Care Plans & Visits, Medication, Family Contacts
-- ============================================================

CREATE TABLE IF NOT EXISTS public.glife_caregiver_links (
    id bigserial PRIMARY KEY,
    patient_user_id uuid NOT NULL REFERENCES public.glife_users(id) ON DELETE CASCADE,
    caregiver_user_id uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    caregiver_gmail varchar(255) NOT NULL,
    relationship_type varchar(64) NOT NULL DEFAULT 'CAREGIVER',
    biometric_verified boolean NOT NULL DEFAULT false,
    biometric_method varchar(64),
    can_view_records boolean NOT NULL DEFAULT true,
    can_trigger_sos boolean NOT NULL DEFAULT true,
    can_manage_care boolean NOT NULL DEFAULT true,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    linked_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_bedridden_care_plans (
    id bigserial PRIMARY KEY,
    patient_user_id uuid NOT NULL REFERENCES public.glife_users(id) ON DELETE CASCADE,
    assigned_caregiver_id bigint REFERENCES public.glife_caregiver_links(id) ON DELETE SET NULL,
    assigned_staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE SET NULL,
    mobility_level varchar(64) NOT NULL DEFAULT 'BEDRIDDEN',
    turn_interval_hours integer NOT NULL DEFAULT 2,
    nutrition_notes text,
    care_instructions text,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_bedridden_care_visits (
    id bigserial PRIMARY KEY,
    care_plan_id bigint REFERENCES public.glife_bedridden_care_plans(id) ON DELETE CASCADE,
    patient_user_id uuid NOT NULL REFERENCES public.glife_users(id) ON DELETE CASCADE,
    performer_user_id uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    performer_staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE SET NULL,
    visit_type varchar(64) NOT NULL DEFAULT 'ROUTINE_CARE',
    started_at timestamptz NOT NULL DEFAULT now(),
    closed_at timestamptz,
    worked_minutes integer NOT NULL DEFAULT 0,
    vitals_or_skin_note text,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_medication_schedules (
    id bigserial PRIMARY KEY,
    patient_user_id uuid NOT NULL REFERENCES public.glife_users(id) ON DELETE CASCADE,
    medicine_herb_id bigint REFERENCES public.glife_medicines_herbs_catalog(id) ON DELETE SET NULL,
    medication_name varchar(200) NOT NULL,
    dosage_instruction text NOT NULL,
    scheduled_times text[] NOT NULL DEFAULT '{}'::text[],
    taken_count integer NOT NULL DEFAULT 0,
    last_taken_at timestamptz,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_family_emergency_contacts (
    id bigserial PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES public.glife_users(id) ON DELETE CASCADE,
    contact_name varchar(160) NOT NULL,
    relationship_role varchar(64),
    phone_number varchar(64),
    email varchar(255),
    priority_order integer NOT NULL DEFAULT 1,
    notify_on_sos boolean NOT NULL DEFAULT true,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_glife_caregiver_patient
    ON public.glife_caregiver_links (patient_user_id, is_active);

CREATE INDEX IF NOT EXISTS idx_glife_bedridden_visits_patient
    ON public.glife_bedridden_care_visits (patient_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_glife_family_contacts_user
    ON public.glife_family_emergency_contacts (user_id, priority_order);