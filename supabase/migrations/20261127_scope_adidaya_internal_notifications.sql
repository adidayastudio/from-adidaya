BEGIN;

CREATE OR REPLACE FUNCTION public.adidaya_internal_notification_recipients()
RETURNS TABLE (user_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT p.id
    FROM public.profiles p
    LEFT JOIN public.adidaya_organization_members member ON member.user_id = p.id
    WHERE coalesce(member.status, lower(p.status::text), 'active') = 'active'
      AND coalesce(member.role, 'member') NOT IN ('viewer', 'system')
      AND (
          member.role = 'superadmin'
          OR regexp_replace(
              lower(coalesce(
                  (SELECT nullif(btrim(ur.role::text), '') FROM public.user_roles ur WHERE ur.user_id = p.id),
                  nullif(btrim(p.role::text), ''),
                  member.role
              )),
              '[[:space:]_-]+', '', 'g'
          ) IN ('admin', 'administrator', 'superadmin', 'supervisor', 'manager')
      );
$$;

REVOKE ALL ON FUNCTION public.adidaya_internal_notification_recipients() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adidaya_internal_notification_recipients() TO authenticated;

ALTER TABLE public.crew_requests ALTER COLUMN created_by SET DEFAULT auth.uid();

CREATE OR REPLACE FUNCTION public.notify_crew_request_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    crew_name text;
    request_label text;
    request_link text;
BEGIN
    SELECT name INTO crew_name FROM public.crew_members WHERE id = NEW.crew_id;
    crew_name := coalesce(crew_name, 'A crew member');
    request_label := CASE NEW.type
        WHEN 'LEAVE' THEN 'Leave'
        WHEN 'KASBON' THEN 'Cash Advance'
        WHEN 'REIMBURSE' THEN 'Reimbursement'
        ELSE coalesce(NEW.type::text, 'Request')
    END;
    request_link := '/feel/crew?tab=requests&requestId=' || NEW.id::text;

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.notifications (user_id, type, category, title, description, link, metadata)
        SELECT recipient.user_id, 'info', 'crew', 'Crew Request • ' || request_label,
               crew_name || ' submitted a ' || request_label || ' request.',
               request_link, jsonb_build_object('requestId', NEW.id, 'crewId', NEW.crew_id)
        FROM public.adidaya_internal_notification_recipients() recipient
        WHERE recipient.user_id IS DISTINCT FROM coalesce(auth.uid(), NEW.created_by);
    ELSIF OLD.status IS DISTINCT FROM NEW.status
          AND NEW.created_by IS NOT NULL
          AND NEW.created_by IS DISTINCT FROM auth.uid() THEN
        INSERT INTO public.notifications (user_id, type, category, title, description, link, metadata)
        VALUES (
            NEW.created_by,
            CASE WHEN NEW.status = 'APPROVED' THEN 'success'::public.notification_type ELSE 'warning'::public.notification_type END,
            'crew', 'Crew Request • ' || NEW.status,
            crew_name || ' • ' || request_label || ' request: ' || lower(NEW.status::text),
            request_link, jsonb_build_object('requestId', NEW.id, 'status', NEW.status)
        );
    END IF;

    RETURN NEW;
EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Crew notification error: %', SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_notify_crew_request ON public.crew_requests;
CREATE TRIGGER tr_notify_crew_request
    AFTER INSERT OR UPDATE ON public.crew_requests
    FOR EACH ROW EXECUTE FUNCTION public.notify_crew_request_change();

COMMIT;
