-- ============================================================
-- G-LIFE Pharmacy & Continuous Forecast Triggers - 12
-- 1. Auto-calculate total_amount & commission_amount from glife_pharma_suppliers
-- 2. Default forecast_anchor_at to now() for continuous real-time forecasting
-- ============================================================

CREATE OR REPLACE FUNCTION public.glife_fn_calc_pharmacy_order_totals()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_comm_rate numeric := 0;
    v_qty numeric := 0;
    v_unit_cost numeric := 0;
    v_total numeric := 0;
BEGIN
    v_qty := GREATEST(0, COALESCE(NEW.ordered_qty, 0));
    v_unit_cost := GREATEST(0, COALESCE(NEW.unit_cost, 0));
    v_total := ROUND((v_qty * v_unit_cost)::numeric, 2);

    IF NEW.total_amount IS NULL OR COALESCE(NEW.total_amount, 0) = 0 THEN
        NEW.total_amount := v_total;
    END IF;

    IF NEW.supplier_id IS NOT NULL THEN
        SELECT COALESCE(s.commission_rate_percent, 0)
        INTO v_comm_rate
        FROM public.glife_pharma_suppliers s
        WHERE s.id = NEW.supplier_id;
    END IF;

    IF NEW.commission_amount IS NULL OR COALESCE(NEW.commission_amount, 0) = 0 THEN
        NEW.commission_amount := ROUND((COALESCE(NEW.total_amount, v_total) * COALESCE(v_comm_rate, 0) / 100.0)::numeric, 2);
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_glife_pharmacy_order_calc_totals ON public.glife_pharmacy_stock_orders;
CREATE TRIGGER trg_glife_pharmacy_order_calc_totals
    BEFORE INSERT OR UPDATE OF supplier_id, ordered_qty, unit_cost, total_amount, commission_amount
    ON public.glife_pharmacy_stock_orders
    FOR EACH ROW
    EXECUTE FUNCTION public.glife_fn_calc_pharmacy_order_totals();

CREATE OR REPLACE FUNCTION public.glife_fn_set_continuous_forecast_anchor()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.forecast_anchor_at IS NULL THEN
        NEW.forecast_anchor_at := now();
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_glife_forecast_anchor_now ON public.glife_continuous_health_forecasts;
CREATE TRIGGER trg_glife_forecast_anchor_now
    BEFORE INSERT
    ON public.glife_continuous_health_forecasts
    FOR EACH ROW
    EXECUTE FUNCTION public.glife_fn_set_continuous_forecast_anchor();
