-- ============================================================
-- G-LIFE Schema Patch - 07
-- Normalize user_id (text -> uuid) & Link Foreign Keys to glife_users(id)
-- Safe execution: checks data validity before casting & linking
-- ============================================================

DO $$
DECLARE
    v_tbl text;
    v_non_uuid_count bigint;
    v_orphan_count bigint;
    v_tables text[] := ARRAY[
        'glife_care_activity_logs',
        'glife_care_orders_referrals',
        'glife_iot_vitals_logs',
        'glife_patient_profiles',
        'glife_symptom_events'
    ];
    v_fk_name text;
    v_on_delete text;
BEGIN
    FOREACH v_tbl IN ARRAY v_tables
    LOOP
        -- 1. Check if column is still text/varchar
        IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = v_tbl
              AND column_name = 'user_id'
              AND data_type <> 'uuid'
        ) THEN
            -- Check non-empty values that are not valid UUID format
            EXECUTE format(
                'SELECT count(*) FROM public.%I WHERE user_id IS NOT NULL AND btrim(user_id) <> '''' AND user_id !~* ''^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$''',
                v_tbl
            ) INTO v_non_uuid_count;

            IF v_non_uuid_count > 0 THEN
                RAISE NOTICE 'SKIP %: found % non-UUID user_id rows. Clean or map those rows first.', v_tbl, v_non_uuid_count;
                CONTINUE;
            END IF;

            -- Convert valid UUID strings (and empty strings -> NULL) to uuid
            EXECUTE format(
                'ALTER TABLE public.%I ALTER COLUMN user_id TYPE uuid USING NULLIF(btrim(user_id), '''')::uuid',
                v_tbl
            );
            RAISE NOTICE 'CONVERTED %: user_id is now uuid.', v_tbl;
        END IF;

        -- 2. Check orphan user_id values not present in public.glife_users(id)
        EXECUTE format(
            'SELECT count(*) FROM public.%I t WHERE t.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.glife_users u WHERE u.id = t.user_id)',
            v_tbl
        ) INTO v_orphan_count;

        IF v_orphan_count > 0 THEN
            RAISE NOTICE 'SKIP FK on %: found % rows whose user_id does not exist in glife_users(id).', v_tbl, v_orphan_count;
            CONTINUE;
        END IF;

        -- 3. Add Foreign Key if not already present
        v_fk_name := v_tbl || '_user_id_fkey';
        v_on_delete := CASE
            WHEN v_tbl = 'glife_patient_profiles' THEN 'ON DELETE CASCADE'
            ELSE 'ON DELETE SET NULL'
        END;

        IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conname = v_fk_name
              AND conrelid = ('public.' || v_tbl)::regclass
        ) THEN
            EXECUTE format(
                'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (user_id) REFERENCES public.glife_users(id) %s',
                v_tbl,
                v_fk_name,
                v_on_delete
            );
            RAISE NOTICE 'ADDED FK % on % (%).', v_fk_name, v_tbl, v_on_delete;
        END IF;
    END LOOP;
END $$;