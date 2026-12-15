-- ============================================================
-- G-LIFE Schema Security Patch - 09
-- Add RLS policies for the remaining 3 glife_* tables:
--   1. glife_module_ai_lessons
--   2. glife_otp_verifications
--   3. glife_pos_sales_orders
-- ============================================================

-- 1. glife_module_ai_lessons
ALTER TABLE IF EXISTS public.glife_module_ai_lessons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS glife_module_ai_lessons_auth_read ON public.glife_module_ai_lessons;
CREATE POLICY glife_module_ai_lessons_auth_read ON public.glife_module_ai_lessons
    FOR SELECT
    TO authenticated
    USING (coalesce(is_verified, false) = true OR public.glife_is_admin_or_staff());

DROP POLICY IF EXISTS glife_module_ai_lessons_admin_all ON public.glife_module_ai_lessons;
CREATE POLICY glife_module_ai_lessons_admin_all ON public.glife_module_ai_lessons
    FOR ALL
    TO authenticated
    USING (public.glife_is_admin_or_staff())
    WITH CHECK (public.glife_is_admin_or_staff());

-- 2. glife_otp_verifications (restricted to admin/staff; server/service_role bypasses RLS)
ALTER TABLE IF EXISTS public.glife_otp_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS glife_otp_verifications_admin_all ON public.glife_otp_verifications;
CREATE POLICY glife_otp_verifications_admin_all ON public.glife_otp_verifications
    FOR ALL
    TO authenticated
    USING (public.glife_is_admin_or_staff())
    WITH CHECK (public.glife_is_admin_or_staff());

-- 3. glife_pos_sales_orders
ALTER TABLE IF EXISTS public.glife_pos_sales_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS glife_pos_sales_orders_customer_select ON public.glife_pos_sales_orders;
CREATE POLICY glife_pos_sales_orders_customer_select ON public.glife_pos_sales_orders
    FOR SELECT
    TO authenticated
    USING (customer_user_id = auth.uid() OR public.glife_is_admin_or_staff());

DROP POLICY IF EXISTS glife_pos_sales_orders_admin_all ON public.glife_pos_sales_orders;
CREATE POLICY glife_pos_sales_orders_admin_all ON public.glife_pos_sales_orders
    FOR ALL
    TO authenticated
    USING (public.glife_is_admin_or_staff())
    WITH CHECK (public.glife_is_admin_or_staff());