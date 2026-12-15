CREATE OR REPLACE FUNCTION public.glife_fn_calc_task_worked_minutes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.closed_at IS NOT NULL AND NEW.started_at IS NOT NULL THEN
        IF NEW.closed_at < NEW.started_at THEN
            RAISE EXCEPTION 'closed_at cannot be earlier than started_at';
        END IF;
        NEW.worked_minutes := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NEW.closed_at - NEW.started_at)) / 60)::integer);
        IF coalesce(NEW.is_closed, false) = false THEN
            NEW.is_closed := true;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_glife_task_closure_calc_minutes ON public.glife_staff_task_closures;
CREATE TRIGGER trg_glife_task_closure_calc_minutes
    BEFORE INSERT OR UPDATE OF started_at, closed_at, is_closed
    ON public.glife_staff_task_closures
    FOR EACH ROW
    EXECUTE FUNCTION public.glife_fn_calc_task_worked_minutes();

CREATE OR REPLACE FUNCTION public.glife_fn_calc_shift_worked_minutes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.check_out_at IS NOT NULL AND NEW.check_in_at IS NOT NULL THEN
        IF NEW.check_out_at < NEW.check_in_at THEN
            RAISE EXCEPTION 'check_out_at cannot be earlier than check_in_at';
        END IF;
        NEW.total_worked_minutes := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NEW.check_out_at - NEW.check_in_at)) / 60)::integer);
        IF NEW.shift_status IS NULL OR btrim(NEW.shift_status) = '' OR upper(NEW.shift_status) = 'OPEN' THEN
            NEW.shift_status := 'CLOSED';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_glife_shift_calc_worked_minutes ON public.glife_staff_work_shifts;
CREATE TRIGGER trg_glife_shift_calc_worked_minutes
    BEFORE INSERT OR UPDATE OF check_in_at, check_out_at, shift_status
    ON public.glife_staff_work_shifts
    FOR EACH ROW
    EXECUTE FUNCTION public.glife_fn_calc_shift_worked_minutes();

CREATE OR REPLACE FUNCTION public.glife_fn_sync_disbursement_approvals()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_req_id bigint;
    v_sup_count integer;
    v_primary_done boolean;
BEGIN
    IF NEW.target_table = 'glife_disbursement_requests'
       AND upper(coalesce(NEW.decision, '')) IN ('APPROVED', 'APPROVE', 'COSIGNED')
       AND NEW.target_record_id ~ '^[0-9]+$' THEN

        v_req_id := NEW.target_record_id::bigint;

        SELECT count(*)
        INTO v_sup_count
        FROM public.glife_approval_steps_logs l
        WHERE l.target_table = 'glife_disbursement_requests'
          AND l.target_record_id = NEW.target_record_id
          AND upper(coalesce(l.decision, '')) IN ('APPROVED', 'APPROVE')
          AND upper(coalesce(l.step_type, '')) <> 'PRIMARY_COSIGN';

        SELECT EXISTS (
            SELECT 1
            FROM public.glife_approval_steps_logs l
            WHERE l.target_table = 'glife_disbursement_requests'
              AND l.target_record_id = NEW.target_record_id
              AND upper(coalesce(l.decision, '')) IN ('APPROVED', 'APPROVE', 'COSIGNED')
              AND upper(coalesce(l.step_type, '')) = 'PRIMARY_COSIGN'
        )
        INTO v_primary_done;

        UPDATE public.glife_disbursement_requests r
        SET supervisor_approval_count = COALESCE(v_sup_count, 0),
            primary_cosign_done = COALESCE(v_primary_done, false),
            updated_at = now()
        WHERE r.id = v_req_id;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_glife_approval_step_sync_disbursement ON public.glife_approval_steps_logs;
CREATE TRIGGER trg_glife_approval_step_sync_disbursement
    AFTER INSERT OR UPDATE OF decision, step_type
    ON public.glife_approval_steps_logs
    FOR EACH ROW
    EXECUTE FUNCTION public.glife_fn_sync_disbursement_approvals();
