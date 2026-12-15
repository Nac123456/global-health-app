a-- ============================================================
-- G-LIFE Schema Expansion - Category A (6 Tables)
-- Area/Org Access, Multi-step Approval, Menu/Field Audit
-- ============================================================

CREATE TABLE IF NOT EXISTS public.glife_geo_access_policies (
    id bigserial PRIMARY KEY,
    continent_code varchar(32) NOT NULL DEFAULT 'AS',
    country_code varchar(32) NOT NULL DEFAULT 'TH',
    province_name varchar(128),
    district_name varchar(128),
    subdistrict_name varchar(128),
    staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE CASCADE,
    user_id uuid REFERENCES public.glife_users(id) ON DELETE CASCADE,
    menu_key varchar(64) NOT NULL,
    can_view boolean NOT NULL DEFAULT true,
    can_create boolean NOT NULL DEFAULT false,
    can_update boolean NOT NULL DEFAULT false,
    can_delete boolean NOT NULL DEFAULT false,
    can_approve boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_org_roles_hierarchy (
    id bigserial PRIMARY KEY,
    role_code varchar(64) NOT NULL UNIQUE,
    role_name varchar(128) NOT NULL,
    hierarchy_level integer NOT NULL DEFAULT 1,
    parent_role_code varchar(64),
    department_scope varchar(128),
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_approval_workflows (
    id bigserial PRIMARY KEY,
    workflow_code varchar(64) NOT NULL UNIQUE,
    workflow_name varchar(160) NOT NULL,
    target_table varchar(100) NOT NULL,
    min_supervisor_approvals integer NOT NULL DEFAULT 2,
    require_primary_co_sign boolean NOT NULL DEFAULT true,
    amount_threshold numeric(14,2) DEFAULT 0,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_approval_steps_logs (
    id bigserial PRIMARY KEY,
    workflow_id bigint REFERENCES public.glife_approval_workflows(id) ON DELETE SET NULL,
    target_table varchar(100) NOT NULL,
    target_record_id text NOT NULL,
    step_no integer NOT NULL DEFAULT 1,
    step_type varchar(40) NOT NULL DEFAULT 'SUPERVISOR_APPROVAL',
    approver_staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE SET NULL,
    approver_user_id uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    decision varchar(32) NOT NULL DEFAULT 'APPROVED',
    note text,
    recorded_gps text,
    acted_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_menu_field_permissions (
    id bigserial PRIMARY KEY,
    ui_side varchar(20) NOT NULL DEFAULT 'BOTH', -- FRONTEND / BACKEND / BOTH
    menu_key varchar(64) NOT NULL,
    field_name varchar(100),
    role_code varchar(64),
    user_id uuid REFERENCES public.glife_users(id) ON DELETE CASCADE,
    is_visible boolean NOT NULL DEFAULT true,
    is_editable boolean NOT NULL DEFAULT false,
    updated_by uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_field_change_logs (
    id bigserial PRIMARY KEY,
    table_name varchar(100) NOT NULL,
    record_id text NOT NULL,
    menu_key varchar(64),
    field_name varchar(100) NOT NULL,
    old_value text,
    new_value text,
    changed_by_user_id uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    changed_by_staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE SET NULL,
    recorded_gps text,
    changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_glife_geo_access_area
    ON public.glife_geo_access_policies (continent_code, country_code, province_name, district_name, subdistrict_name);

CREATE INDEX IF NOT EXISTS idx_glife_approval_steps_target
    ON public.glife_approval_steps_logs (target_table, target_record_id);

CREATE INDEX IF NOT EXISTS idx_glife_field_change_target
    ON public.glife_field_change_logs (table_name, record_id, changed_at DESC);