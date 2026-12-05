-- Reuse vacant sequence numbers on new requests. Leave existing numbers intact.
CREATE OR REPLACE FUNCTION public.assign_request_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
    project_filter text;
    number_taken boolean;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.request_number IS NOT NULL AND NEW.request_number IS DISTINCT FROM OLD.request_number THEN
            RAISE EXCEPTION 'A saved Finance request number cannot be changed.';
        END IF;
        IF NEW.project_id IS NOT DISTINCT FROM OLD.project_id
           AND NEW.request_number IS NOT DISTINCT FROM OLD.request_number THEN
            RETURN NEW;
        END IF;
    END IF;

    -- Serialize allocations within a request table and project.
    PERFORM pg_advisory_xact_lock(hashtextextended(
        TG_TABLE_NAME || ':' || COALESCE(NEW.project_id::text, 'no-project'), 0
    ));
    project_filter := CASE WHEN NEW.project_id IS NULL THEN 'project_id IS NULL' ELSE 'project_id = $1' END;

    IF NEW.request_number IS NULL THEN
        EXECUTE format(
            'WITH used AS MATERIALIZED (
                SELECT DISTINCT request_number::bigint AS number
                FROM public.%I WHERE %s AND request_number > 0
            ), candidates AS (
                SELECT 1::bigint AS number
                UNION ALL SELECT number + 1 FROM used
            )
            SELECT MIN(candidate.number)::integer
            FROM candidates candidate
            WHERE NOT EXISTS (SELECT 1 FROM used WHERE used.number = candidate.number)',
            TG_TABLE_NAME, project_filter
        ) INTO NEW.request_number USING NEW.project_id;
    ELSE
        EXECUTE format(
            'SELECT EXISTS (
                SELECT 1 FROM public.%I WHERE %s AND request_number = $2 AND id IS DISTINCT FROM $3
            )', TG_TABLE_NAME, project_filter
        ) INTO number_taken USING NEW.project_id, NEW.request_number, NEW.id;
        IF number_taken THEN
            RAISE EXCEPTION 'Request number % already exists in the selected project. Choose another project or keep the original project.', NEW.request_number;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_purchasing_number ON public.purchasing_requests;
CREATE TRIGGER trg_assign_purchasing_number
BEFORE INSERT OR UPDATE OF project_id, request_number ON public.purchasing_requests
FOR EACH ROW EXECUTE FUNCTION public.assign_request_number();

DROP TRIGGER IF EXISTS trg_assign_reimburse_number ON public.reimbursement_requests;
CREATE TRIGGER trg_assign_reimburse_number
BEFORE INSERT OR UPDATE OF project_id, request_number ON public.reimbursement_requests
FOR EACH ROW EXECUTE FUNCTION public.assign_request_number();
