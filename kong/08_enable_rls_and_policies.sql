-- ============================================================
-- G-LIFE Schema Security Patch - 08 (Clean & Verified)
-- Enable RLS across all public.glife_* tables & add base policies
-- ============================================================

-- 1. Helper function to check Admin / Co-Admin / Active Staff for current auth.uid()
CREATE OR REPLACE FUNCTION public.glife_is_admin_or_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        EXISTS (
            SELECT 1
            FROM public.glife_users u
            WHERE u.id = auth.uid()
              AND upper(coalesce(u.relation_role, '')) IN (
                  'ADMIN', 'SUPER_ADMIN', 'CO_ADMIN', 'MANAGER',
                  'DOCTOR', 'NURSE', 'PSYCHIATRIST', 'STAFF'
              )
        )
        OR EXISTS (
            SELECT 1
            FROM public.glife_staff_directory s
            WHERE s.id = auth.uid()
              AND coalesce(s.is_active, true) = true
        );
$$;

-- 2. Enable RLS on every public.glife_* table
DO $$
DECLARE
    v_tbl text;
BEGIN
    FOR v_tbl IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
          AND tablename LIKE 'glife_%'
        ORDER BY tablename
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', v_tbl);
    END LOOP;
END $$;

-- 3. Core user & staff access policies
DROP POLICY IF EXISTS glife_users_select_policy ON public.glife_users;
CREATE POLICY glife_users_select_policy ON public.glife_users
    FOR SELECT
    TO authenticated
    USING (id = auth.uid() OR public.glife_is_admin_or_staff());

DROP POLICY IF EXISTS glife_users_update_policy ON public.glife_users;
CREATE POLICY glife_users_update_policy ON public.glife_users
    FOR UPDATE
    TO authenticated
    USING (id = auth.uid() OR public.glife_is_admin_or_staff())
    WITH CHECK (id = auth.uid() OR public.glife_is_admin_or_staff());

DROP POLICY IF EXISTS glife_staff_directory_select_policy ON public.glife_staff_directory;
CREATE POLICY glife_staff_directory_select_policy ON public.glife_staff_directory
    FOR SELECT
    TO authenticated
    USING (id = auth.uid() OR public.glife_is_admin_or_staff());

-- 4. Owner or Admin/Staff policies for tables having user_id (uuid) column
DO $$
DECLARE
    v_tbl text;
    v_pol_select text;
    v_pol_insert text;
    v_pol_update text;
BEGIN
    FOR v_tbl IN
        SELECT c.table_name
        FROM information_schema.columns c
        JOIN pg_tables t
          ON t.schemaname = c.table_schema
         AND t.tablename = c.table_name
        WHERE c.table_schema = 'public'
          AND c.table_name LIKE 'glife_%'
          AND c.column_name = 'user_id'
          AND c.data_type = 'uuid'
        ORDER BY c.table_name
    LOOP
        v_pol_select := v_tbl || '_rls_select';
        v_pol_insert := v_tbl || '_rls_insert';
        v_pol_update := v_tbl || '_rls_update';

        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_pol_select, v_tbl);
        EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.glife_is_admin_or_staff());',
            v_pol_select, v_tbl
        );

        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_pol_insert, v_tbl);
        EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() OR public.glife_is_admin_or_staff());',
            v_pol_insert, v_tbl
        );

        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_pol_update, v_tbl);
        EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (user_id = auth.uid() OR public.glife_is_admin_or_staff()) WITH CHECK (user_id = auth.uid() OR public.glife_is_admin_or_staff());',
            v_pol_update, v_tbl
        );
    END LOOP;
END $$;

-- 5. Patient / Caregiver / Admin-Staff access policies for tables having patient_user_id (uuid) column
DO $$
DECLARE
    v_tbl text;
    v_pol_select text;
    v_pol_insert text;
    v_pol_update text;
BEGIN
    FOR v_tbl IN
        SELECT c.table_name
        FROM information_schema.columns c
        JOIN pg_tables t
          ON t.schemaname = c.table_schema
         AND t.tablename = c.table_name
        WHERE c.table_schema = 'public'
          AND c.table_name LIKE 'glife_%'
          AND c.column_name = 'patient_user_id'
          AND c.data_type = 'uuid'
        ORDER BY c.table_name
    LOOP
        v_pol_select := v_tbl || '_patient_rls_select';
        v_pol_insert := v_tbl || '_patient_rls_insert';
        v_pol_update := v_tbl || '_patient_rls_update';

        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_pol_select, v_tbl);
        EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (
                patient_user_id = auth.uid()
                OR public.glife_is_admin_or_staff()
                OR EXISTS (
                    SELECT 1 FROM public.glife_caregiver_links gcl
                    WHERE gcl.patient_user_id = %I.patient_user_id
                      AND gcl.caregiver_user_id = auth.uid()
                      AND coalesce(gcl.is_active, true) = true
                      AND coalesce(gcl.can_view_records, true) = true
                )
            );',
            v_pol_select, v_tbl, v_tbl
        );

        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_pol_insert, v_tbl);
        EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (
                patient_user_id = auth.uid()
                OR public.glife_is_admin_or_staff()
                OR EXISTS (
                    SELECT 1 FROM public.glife_caregiver_links gcl
                    WHERE gcl.patient_user_id = %I.patient_user_id
                      AND gcl.caregiver_user_id = auth.uid()
                      AND coalesce(gcl.is_active, true) = true
                      AND coalesce(gcl.can_manage_care, true) = true
                )
            );',
            v_pol_insert, v_tbl, v_tbl
        );

        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_pol_update, v_tbl);
        EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (
                patient_user_id = auth.uid()
                OR public.glife_is_admin_or_staff()
                OR EXISTS (
                    SELECT 1 FROM public.glife_caregiver_links gcl
                    WHERE gcl.patient_user_id = %I.patient_user_id
                      AND gcl.caregiver_user_id = auth.uid()
                      AND coalesce(gcl.is_active, true) = true
                      AND coalesce(gcl.can_manage_care, true) = true
                )
            ) WITH CHECK (
                patient_user_id = auth.uid()
                OR public.glife_is_admin_or_staff()
                OR EXISTS (
                    SELECT 1 FROM public.glife_caregiver_links gcl
                    WHERE gcl.patient_user_id = %I.patient_user_id
                      AND gcl.caregiver_user_id = auth.uid()
                      AND coalesce(gcl.is_active, true) = true
                      AND coalesce(gcl.can_manage_care, true) = true
                )
            );',
            v_pol_update, v_tbl, v_tbl, v_tbl
        );
    END LOOP;
END $$;

-- 6. Admin/Staff & Authenticated catalog/reference policies
DO $$
DECLARE
    v_tbl text;
    v_admin_tables text[] := ARRAY[
        'glife_geo_access_policies',
        'glife_org_roles_hierarchy',
        'glife_approval_workflows',
        'glife_approval_steps_logs',
        'glife_menu_field_permissions',
        'glife_field_change_logs',
        'glife_revenue_share_splits',
        'glife_disbursement_requests',
        'glife_accounting_ledger_entries',
        'glife_pharma_suppliers',
        'glife_pharmacy_stock_orders',
        'glife_staff_work_shifts',
        'glife_staff_task_closures',
        'glife_backup_snapshots_log',
        'glife_decoy_integrity_registry',
        'glife_audit_trail'
    ];
BEGIN
    FOREACH v_tbl IN ARRAY v_admin_tables
    LOOP
        IF to_regclass('public.' || v_tbl) IS NOT NULL THEN
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_tbl || '_admin_all', v_tbl);
            EXECUTE format(
                'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.glife_is_admin_or_staff()) WITH CHECK (public.glife_is_admin_or_staff());',
                v_tbl || '_admin_all', v_tbl
            );
        END IF;
    END LOOP;
END $$;

DO $$
DECLARE
    v_tbl text;
    v_ref_tables text[] := ARRAY[
        'glife_coin_exchange_rates',
        'glife_coin_reward_rules',
        'glife_inventory_items',
        'glife_medicines_herbs_catalog',
        'glife_iot_devices_catalog',
        'glife_game_boards_tiles',
        'glife_ai_department_routing',
        'glife_ai_knowledge',
        'glife_geo_org_hierarchy'
    ];
BEGIN
    FOREACH v_tbl IN ARRAY v_ref_tables
    LOOP
        IF to_regclass('public.' || v_tbl) IS NOT NULL THEN
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_tbl || '_auth_read', v_tbl);
            EXECUTE format(
                'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (true);',
                v_tbl || '_auth_read', v_tbl
            );
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', v_tbl || '_admin_write', v_tbl);
            EXECUTE format(
                'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.glife_is_admin_or_staff()) WITH CHECK (public.glife_is_admin_or_staff());',
                v_tbl || '_admin_write', v_tbl
            );
        END IF;
    END LOOP;
END $$;

-- 7. Immutable security log: authenticated users can insert events, admin/staff can read
DROP POLICY IF EXISTS glife_immutable_security_log_insert ON public.glife_immutable_security_log;
CREATE POLICY glife_immutable_security_log_insert ON public.glife_immutable_security_log
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS glife_immutable_security_log_select ON public.glife_immutable_security_log;
CREATE POLICY glife_immutable_security_log_select ON public.glife_immutable_security_log
    FOR SELECT
    TO authenticated
    USING (public.glife_is_admin_or_staff());