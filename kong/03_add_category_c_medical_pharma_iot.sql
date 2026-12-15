-- ============================================================
-- G-LIFE Schema Expansion - Category C (7 Tables)
-- Pharma Suppliers, Medicines/Herbs, Pharmacy Orders, IoT Devices, Shifts & Task Closure
-- ============================================================

CREATE TABLE IF NOT EXISTS public.glife_pharma_suppliers (
    id bigserial PRIMARY KEY,
    supplier_code varchar(64) NOT NULL UNIQUE,
    supplier_name varchar(200) NOT NULL,
    contact_info text,
    commission_rate_percent numeric(6,2) NOT NULL DEFAULT 0.00,
    revenue_share_percent numeric(6,2) NOT NULL DEFAULT 0.00,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_medicines_herbs_catalog (
    id bigserial PRIMARY KEY,
    item_code varchar(64) NOT NULL UNIQUE,
    item_name varchar(200) NOT NULL,
    item_type varchar(40) NOT NULL DEFAULT 'MEDICINE', -- MEDICINE / HERB / SUPPLEMENT
    supplier_id bigint REFERENCES public.glife_pharma_suppliers(id) ON DELETE SET NULL,
    ip_owner_note text,
    unit_cost numeric(14,2) NOT NULL DEFAULT 0.00,
    unit_price numeric(14,2) NOT NULL DEFAULT 0.00,
    coin_exchange_value numeric(14,2) NOT NULL DEFAULT 0.00,
    stock_qty numeric(14,2) NOT NULL DEFAULT 0.00,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_pharmacy_stock_orders (
    id bigserial PRIMARY KEY,
    order_no varchar(64) NOT NULL UNIQUE,
    supplier_id bigint REFERENCES public.glife_pharma_suppliers(id) ON DELETE SET NULL,
    medicine_herb_id bigint REFERENCES public.glife_medicines_herbs_catalog(id) ON DELETE SET NULL,
    ordered_qty numeric(14,2) NOT NULL DEFAULT 0.00,
    unit_cost numeric(14,2) NOT NULL DEFAULT 0.00,
    total_amount numeric(14,2) NOT NULL DEFAULT 0.00,
    commission_amount numeric(14,2) NOT NULL DEFAULT 0.00,
    order_status varchar(32) NOT NULL DEFAULT 'PENDING',
    ordered_by_staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE SET NULL,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_iot_devices_catalog (
    id bigserial PRIMARY KEY,
    device_code varchar(64) NOT NULL UNIQUE,
    device_name varchar(200) NOT NULL,
    device_category varchar(64) NOT NULL DEFAULT 'HEALTH_SENSOR',
    manufacturer_or_partner varchar(160),
    retail_price numeric(14,2) NOT NULL DEFAULT 0.00,
    glife_share_percent numeric(6,2) NOT NULL DEFAULT 10.00,
    is_active boolean NOT NULL DEFAULT true,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_iot_device_assignments (
    id bigserial PRIMARY KEY,
    device_catalog_id bigint REFERENCES public.glife_iot_devices_catalog(id) ON DELETE SET NULL,
    serial_no varchar(128) NOT NULL UNIQUE,
    user_id uuid REFERENCES public.glife_users(id) ON DELETE CASCADE,
    assigned_by_staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE SET NULL,
    is_active boolean NOT NULL DEFAULT true,
    last_seen_at timestamptz,
    recorded_gps text,
    assigned_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_staff_work_shifts (
    id bigserial PRIMARY KEY,
    staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE CASCADE,
    shift_date date NOT NULL DEFAULT CURRENT_DATE,
    department_name varchar(128),
    check_in_at timestamptz,
    check_out_at timestamptz,
    total_worked_minutes integer NOT NULL DEFAULT 0,
    shift_status varchar(32) NOT NULL DEFAULT 'OPEN',
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.glife_staff_task_closures (
    id bigserial PRIMARY KEY,
    staff_id uuid REFERENCES public.glife_staff_directory(id) ON DELETE SET NULL,
    target_user_id uuid REFERENCES public.glife_users(id) ON DELETE SET NULL,
    care_order_id uuid REFERENCES public.glife_care_orders_referrals(id) ON DELETE SET NULL,
    task_type varchar(64) NOT NULL DEFAULT 'MEDICAL_CARE',
    started_at timestamptz NOT NULL DEFAULT now(),
    closed_at timestamptz,
    worked_minutes integer NOT NULL DEFAULT 0,
    closure_note text,
    is_closed boolean NOT NULL DEFAULT false,
    recorded_gps text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_glife_meds_herbs_type
    ON public.glife_medicines_herbs_catalog (item_type, is_active);

CREATE INDEX IF NOT EXISTS idx_glife_iot_assign_user
    ON public.glife_iot_device_assignments (user_id, is_active);

CREATE INDEX IF NOT EXISTS idx_glife_task_closures_staff
    ON public.glife_staff_task_closures (staff_id, is_closed, created_at DESC);