BEGIN;

CREATE TABLE public.crew_member_profiles (
    crew_member_id uuid PRIMARY KEY REFERENCES public.crew_members(id) ON DELETE CASCADE,
    nickname text,
    birth_date date,
    home_address text,
    bank_account_name text,
    photo_path text,
    documents jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(documents) = 'array')
);

ALTER TABLE public.crew_member_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.crew_member_profiles FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.can_manage_crew_profiles()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles p
        LEFT JOIN public.adidaya_organization_members m ON m.user_id = p.id
        LEFT JOIN public.user_roles r ON r.user_id = p.id
        WHERE p.id = auth.uid()
          AND coalesce(m.status::text, lower(p.status::text), 'active') = 'active'
          AND coalesce(m.role::text, 'member') NOT IN ('viewer', 'system')
          AND (
              m.role::text = 'superadmin'
              OR regexp_replace(lower(coalesce(nullif(btrim(r.role::text), ''), m.role::text, '')), '[[:space:]_-]+', '', 'g')
                 IN ('admin', 'administrator', 'superadmin', 'supervisor', 'manager', 'hr', 'pm', 'management', 'ceo', 'owner', 'finance')
          )
    );
$$;

CREATE FUNCTION public.get_crew_member_profile(member_id uuid)
RETURNS public.crew_member_profiles
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    result public.crew_member_profiles;
BEGIN
    IF NOT public.can_manage_crew_profiles() THEN
        RAISE EXCEPTION 'Your account cannot access private crew profiles.' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO result FROM public.crew_member_profiles WHERE crew_member_id = member_id;
    RETURN result;
END;
$$;

CREATE FUNCTION public.save_crew_member_profile(member_id uuid, member_data jsonb, profile_data jsonb)
RETURNS public.crew_members
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    fields public.crew_members;
    profile public.crew_member_profiles;
    result public.crew_members;
BEGIN
    IF NOT public.can_manage_crew_profiles() THEN
        RAISE EXCEPTION 'Your account cannot edit private crew profiles.' USING ERRCODE = '42501';
    END IF;

    fields := jsonb_populate_record(NULL::public.crew_members, member_data);
    profile := jsonb_populate_record(NULL::public.crew_member_profiles, profile_data);

    IF coalesce(btrim(fields.name), '') = '' THEN
        RAISE EXCEPTION 'Full name is required.';
    END IF;
    IF profile.photo_path IS NOT NULL AND split_part(profile.photo_path, '/', 1) <> member_id::text THEN
        RAISE EXCEPTION 'The profile photo must belong to this crew member.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(coalesce(profile.documents, '[]'::jsonb)) doc
        WHERE doc->>'storagePath' IS NOT NULL AND split_part(doc->>'storagePath', '/', 1) <> member_id::text
    ) THEN
        RAISE EXCEPTION 'Documents must belong to this crew member.';
    END IF;

    UPDATE public.crew_members
    SET name = fields.name, initials = fields.initials, nik = fields.nik, phone = fields.phone,
        email = fields.email, role = fields.role, skill_tags = fields.skill_tags, status = fields.status,
        base_daily_rate = fields.base_daily_rate, overtime_daily_rate = fields.overtime_daily_rate,
        ot_rate_1 = fields.ot_rate_1, ot_rate_2 = fields.ot_rate_2, ot_rate_3 = fields.ot_rate_3,
        bank_name = fields.bank_name, bank_account = fields.bank_account
    WHERE id = member_id
    RETURNING * INTO result;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Crew member no longer exists.';
    END IF;

    INSERT INTO public.crew_member_profiles (crew_member_id, nickname, birth_date, home_address, bank_account_name, photo_path, documents)
    VALUES (member_id, profile.nickname, profile.birth_date, profile.home_address,
            profile.bank_account_name, profile.photo_path, coalesce(profile.documents, '[]'::jsonb))
    ON CONFLICT (crew_member_id) DO UPDATE SET
        nickname = excluded.nickname, birth_date = excluded.birth_date, home_address = excluded.home_address,
        bank_account_name = excluded.bank_account_name, photo_path = excluded.photo_path, documents = excluded.documents;

    RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.can_manage_crew_profiles(), public.get_crew_member_profile(uuid), public.save_crew_member_profile(uuid, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_crew_profiles(), public.get_crew_member_profile(uuid), public.save_crew_member_profile(uuid, jsonb, jsonb) TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('crew-profile-documents', 'crew-profile-documents', false, 15728640,
        ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

CREATE POLICY "Crew profile files read" ON storage.objects FOR SELECT TO authenticated
USING (
    bucket_id = 'crew-profile-documents' AND (SELECT public.can_manage_crew_profiles())
    AND EXISTS (SELECT 1 FROM public.crew_members member WHERE member.id::text = (storage.foldername(objects.name))[1])
);

CREATE POLICY "Crew profile files upload" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
    bucket_id = 'crew-profile-documents' AND (SELECT public.can_manage_crew_profiles())
    AND EXISTS (SELECT 1 FROM public.crew_members member WHERE member.id::text = (storage.foldername(objects.name))[1])
);

COMMIT;
