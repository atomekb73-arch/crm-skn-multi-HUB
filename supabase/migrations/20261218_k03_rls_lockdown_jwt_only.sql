-- ==============================================================================
-- MIGRACJA K-03: DOCELOWY LOCKDOWN RLS (WYŁĄCZNIE JWT SUPABASE AUTH, KONIEC Z anon)
-- Data: 2026-12-18
-- Projekt: crm-skn-multi-HUB
--
-- WAŻNE PRZED URUCHOMIENIEM W SUPABASE SQL EDITOR:
--   1. Upewnij się, że w panelu Vercel ustawiono zmienną serwerową
--      SUPABASE_SERVICE_ROLE_KEY (bez prefiksu VITE_) i wykonano redeploy.
--   2. Zaloguj się kontem Superadmina (oraz aktywnymi kontami z innych kół)
--      na komputerze i telefonie, aby mostek /api/auth/session-bridge założył
--      wpisy w auth.users i wystawił tokeny JWT.
--   3. Najpierw sprawdź wynik poniższego zapytania diagnostycznego (odkomentuj):
--        SELECT count(*) AS auth_users_count FROM auth.users;
--        SELECT email FROM auth.users ORDER BY created_at DESC LIMIT 20;
--
-- CO ROBI TA MIGRACJA:
--   1. Tworzy/aktualizuje bezpieczne funkcje pomocnicze RLS (TO authenticated,
--      bez gałęzi ELSE dla anon, bez przestarzałego auth.role()).
--   2. Rozdziela role w bazie:
--        - SELECT: zalogowany użytkownik przypisany do koła (VIEWER / COORDINATOR / ADMIN / SUPER_ADMIN)
--        - INSERT / UPDATE / DELETE: wyłącznie ADMIN / COORDINATOR tego koła lub SUPER_ADMIN
--   3. Blokuje możliwość samodzielnej eskalacji uprawnień w JSONB
--      organization_settings.settings (trigger protect_org_settings_rbac_keys).
--   4. Dla niezalogowanej roli anon zostawia WYŁĄCZNIE:
--        - INSERT do public.quarantine_submissions (formularz rekrutacyjny)
--        - RPC check_recruitment_candidate (bez zwracania full_name / status — koniec z wyciekiem PII)
--        - RPC check_login_email_authorized (zwraca tylko authorized/revoked dla kroku 1 logowania)
--   5. Ustawia security_invoker = true na widoku public.v_effective_access
--      i odbiera SELECT roli anon.
-- ==============================================================================

BEGIN;

-- 0. Funkcja normalizacji ID koła (spójna z frontendem)
CREATE OR REPLACE FUNCTION public.normalize_crm_org_id(raw_org_id TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN raw_org_id IS NULL OR trim(raw_org_id) = '' THEN ''
    WHEN lower(trim(raw_org_id)) IN ('skn-template', 'skn_template', 'default', 'seksuologia', 'skn-seksuologia', 'skn-seksuologii') THEN 'skn_seksuologii'
    WHEN lower(trim(raw_org_id)) IN ('skn-uzaleznien', 'skn-zachowan-ryzykownych', 'skn-psychologii-zachowan-ryzykownych', 'skn_uzaleznienia', 'skn-uzaleznienia', 'sknu') THEN 'uzaleznienia'
    WHEN lower(trim(raw_org_id)) IN ('skn-psychoonkologii', 'skn_psychoonkologii', 'skn-psychoonkologia') THEN 'psychoonkologia'
    WHEN lower(trim(raw_org_id)) IN ('skn_pdim', 'skn-pdim', 'pdim', 'skn-dzieci-i-mlodziezy') THEN 'skn_dzieci_i_mlodziezy'
    ELSE lower(trim(raw_org_id))
  END;
$$;

-- 0b. Jeśli tabela public.user_profiles istnieje bez kolumny auth_user_id, dodaj ją bezpiecznie
--     (wymagana m.in. przez endpointy serwerowe /api/admin/users i /api/auth/session-bridge).
DO $$
BEGIN
  IF to_regclass('public.user_profiles') IS NOT NULL THEN
    ALTER TABLE public.user_profiles
      ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 1. Pomocnik: czy dany e-mail jest zablokowany (revoked_access) dla koła
--    Obsługuje zarówno format tablicowy JSONB ([]), jak i obiektowy ({}).
CREATE OR REPLACE FUNCTION public.is_email_revoked_for_org(p_email TEXT, p_org_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(trim(coalesce(p_email, '')));
  v_org TEXT := public.normalize_crm_org_id(p_org_id);
  v_revoked BOOLEAN := FALSE;
BEGIN
  IF v_email = '' OR v_email = 'atomekb73@gmail.com' THEN
    RETURN FALSE;
  END IF;

  -- Globalne usunięcie w rbac_deleted_users
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_settings os
    WHERE (
      (jsonb_typeof(os.settings->'rbac_deleted_users') = 'object'
        AND coalesce((os.settings->'rbac_deleted_users'->v_email->>'deleted')::boolean, FALSE) = TRUE)
      OR
      (jsonb_typeof(os.settings->'rbac_deleted_users') = 'array'
        AND EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(os.settings->'rbac_deleted_users') elem
          WHERE lower(trim(elem)) = v_email
        ))
    )
  ) INTO v_revoked;

  IF v_revoked THEN
    RETURN TRUE;
  END IF;

  -- Blokada per koło w revoked_access
  IF v_org <> '' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.organization_settings os
      WHERE public.normalize_crm_org_id(os.organization_id) = v_org
        AND (
          (jsonb_typeof(os.settings->'revoked_access') = 'object'
            AND os.settings->'revoked_access' ? v_email
            AND coalesce(os.settings->'revoked_access'->v_email->>'active', 'false') <> 'true')
          OR
          (jsonb_typeof(os.settings->'revoked_access') = 'array'
            AND EXISTS (
              SELECT 1
              FROM jsonb_array_elements(os.settings->'revoked_access') elem
              WHERE lower(trim(coalesce(elem->>'email', trim(both '"' from elem::text)))) = v_email
                AND coalesce(elem->>'active', 'false') <> 'true'
            ))
        )
    ) INTO v_revoked;
  END IF;

  RETURN coalesce(v_revoked, FALSE);
END;
$$;

-- 2. Superadministrator: WYŁĄCZNIE zweryfikowany JWT (auth.uid() IS NOT NULL)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN FALSE
    WHEN lower(trim(coalesce(auth.jwt() ->> 'email', ''))) = 'atomekb73@gmail.com' THEN TRUE
    ELSE FALSE
  END;
$$;

-- 3. Dostęp do odczytu danych koła (VIEWER, COORDINATOR, ADMIN, SUPER_ADMIN)
--    CAŁKOWICIE USUNIĘTO gałąź ELSE dla anon / auth.uid() IS NULL!
CREATE OR REPLACE FUNCTION public.has_access_to_organization(target_org_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_org TEXT := public.normalize_crm_org_id(target_org_id);
  v_hdr_org TEXT := public.normalize_crm_org_id(public.current_tenant_org_id());
  v_ok BOOLEAN := FALSE;
BEGIN
  -- Wymagaj uwierzytelnionego użytkownika JWT i poprawnego koła
  IF v_uid IS NULL OR v_email = '' OR v_org IN ('', 'test') THEN
    RETURN FALSE;
  END IF;

  -- Superadmin ma dostęp do wszystkich kół produkcyjnych
  IF public.is_super_admin() THEN
    RETURN TRUE;
  END IF;

  -- Jeśli klient przekazał nagłówek x-organization-id, musi być zgodny z wierszem
  IF v_hdr_org <> '' AND v_hdr_org <> v_org THEN
    RETURN FALSE;
  END IF;

  -- Natychmiastowa blokada Kill Switch
  IF public.is_email_revoked_for_org(v_email, v_org) THEN
    RETURN FALSE;
  END IF;

  -- A) user_profiles + user_organization_access
  IF to_regclass('public.user_profiles') IS NOT NULL
     AND to_regclass('public.user_organization_access') IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.user_profiles up
      JOIN public.user_organization_access uoa ON uoa.user_id = up.id
      WHERE (
        up.id::text = v_uid::text
        OR up.auth_user_id = v_uid
        OR lower(trim(up.email)) = v_email
      )
        AND up.is_active = TRUE
        AND public.normalize_crm_org_id(uoa.organization_id) = v_org
    ) INTO v_ok;
    IF v_ok THEN RETURN TRUE; END IF;
  END IF;

  -- B) club_memberships
  SELECT EXISTS (
    SELECT 1
    FROM public.club_memberships cm
    WHERE lower(trim(cm.email::text)) = v_email
      AND cm.active = TRUE
      AND public.normalize_crm_org_id(cm.club_id) = v_org
  ) INTO v_ok;
  IF v_ok THEN RETURN TRUE; END IF;

  -- C) organization_settings (rbac_users_registry, access_users, board, supervisors)
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_settings os
    WHERE (
      -- globalny rejestr RBAC w kole hostującym
      (jsonb_typeof(os.settings->'rbac_users_registry') = 'object'
        AND os.settings->'rbac_users_registry' ? v_email
        AND coalesce((os.settings->'rbac_users_registry'->v_email->>'isActive')::boolean, TRUE) = TRUE
        AND EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(coalesce(os.settings->'rbac_users_registry'->v_email->'clubs', '[]'::jsonb)) c
          WHERE public.normalize_crm_org_id(c) = v_org
        ))
      OR
      (public.normalize_crm_org_id(os.organization_id) = v_org AND (
        EXISTS (
          SELECT 1 FROM jsonb_array_elements(coalesce(os.settings->'access_users', '[]'::jsonb)) u
          WHERE lower(trim(coalesce(u->>'email', ''))) = v_email
            AND coalesce(u->>'active', 'true') <> 'false'
            AND coalesce(u->>'status', '') NOT IN ('revoked', 'blocked')
        )
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(coalesce(os.settings->'board', '[]'::jsonb)) b
          WHERE lower(trim(coalesce(b->>'memberEmail', b->>'email', ''))) = v_email
            AND coalesce((b->>'isActive')::boolean, TRUE) = TRUE
            AND coalesce((b->>'accessRevoked')::boolean, FALSE) = FALSE
        )
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(coalesce(os.settings->'supervisors', '[]'::jsonb)) s
          WHERE lower(trim(coalesce(s->>'email', s->>'memberEmail', ''))) = v_email
            AND coalesce((s->>'isActive')::boolean, TRUE) = TRUE
            AND coalesce((s->>'accessRevoked')::boolean, FALSE) = FALSE
        )
      ))
    )
  ) INTO v_ok;

  RETURN coalesce(v_ok, FALSE);
END;
$$;

-- 4. Uprawnienia zapisu (INSERT / UPDATE / DELETE) dla koła: blokuje rolę VIEWER na poziomie bazy!
CREATE OR REPLACE FUNCTION public.can_write_organization(target_org_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_org TEXT := public.normalize_crm_org_id(target_org_id);
  v_ok BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL OR v_email = '' OR v_org IN ('', 'test') THEN
    RETURN FALSE;
  END IF;

  IF public.is_super_admin() THEN
    RETURN TRUE;
  END IF;

  IF NOT public.has_access_to_organization(v_org) THEN
    RETURN FALSE;
  END IF;

  -- A) user_profiles + user_organization_access (wyłącznie role admin/superadmin)
  IF to_regclass('public.user_profiles') IS NOT NULL
     AND to_regclass('public.user_organization_access') IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.user_profiles up
      JOIN public.user_organization_access uoa ON uoa.user_id = up.id
      WHERE (
        up.id::text = v_uid::text
        OR up.auth_user_id = v_uid
        OR lower(trim(up.email)) = v_email
      )
        AND up.is_active = TRUE
        AND public.normalize_crm_org_id(uoa.organization_id) = v_org
        AND lower(coalesce(uoa.role::text, up.role::text, 'user')) IN ('admin', 'superadmin')
    ) INTO v_ok;
    IF v_ok THEN RETURN TRUE; END IF;
  END IF;

  -- B) club_memberships (wyłącznie ADMIN / CLUB_ADMIN / COORDINATOR)
  SELECT EXISTS (
    SELECT 1
    FROM public.club_memberships cm
    WHERE lower(trim(cm.email::text)) = v_email
      AND cm.active = TRUE
      AND public.normalize_crm_org_id(cm.club_id) = v_org
      AND upper(coalesce(cm.role, '')) IN ('SUPER_ADMIN', 'ADMIN', 'CLUB_ADMIN', 'COORDINATOR', 'BOARD', 'ZARZAD')
  ) INTO v_ok;
  IF v_ok THEN RETURN TRUE; END IF;

  -- C) organization_settings (rbac_users_registry role=admin, access_users != VIEWER, board, supervisors)
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_settings os
    WHERE (
      (jsonb_typeof(os.settings->'rbac_users_registry') = 'object'
        AND os.settings->'rbac_users_registry' ? v_email
        AND coalesce((os.settings->'rbac_users_registry'->v_email->>'isActive')::boolean, TRUE) = TRUE
        AND lower(coalesce(os.settings->'rbac_users_registry'->v_email->>'role', 'user')) IN ('admin', 'superadmin')
        AND EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(coalesce(os.settings->'rbac_users_registry'->v_email->'clubs', '[]'::jsonb)) c
          WHERE public.normalize_crm_org_id(c) = v_org
        ))
      OR
      (public.normalize_crm_org_id(os.organization_id) = v_org AND (
        EXISTS (
          SELECT 1 FROM jsonb_array_elements(coalesce(os.settings->'access_users', '[]'::jsonb)) u
          WHERE lower(trim(coalesce(u->>'email', ''))) = v_email
            AND coalesce(u->>'active', 'true') <> 'false'
            AND upper(coalesce(u->>'role_code', u->>'rbacRole', u->>'role', '')) NOT IN ('VIEWER', 'USER', '')
        )
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(coalesce(os.settings->'board', '[]'::jsonb)) b
          WHERE lower(trim(coalesce(b->>'memberEmail', b->>'email', ''))) = v_email
            AND coalesce((b->>'isActive')::boolean, TRUE) = TRUE
            AND coalesce((b->>'accessRevoked')::boolean, FALSE) = FALSE
        )
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(coalesce(os.settings->'supervisors', '[]'::jsonb)) s
          WHERE lower(trim(coalesce(s->>'email', s->>'memberEmail', ''))) = v_email
            AND coalesce((s->>'isActive')::boolean, TRUE) = TRUE
            AND coalesce((s->>'accessRevoked')::boolean, FALSE) = FALSE
        )
      ))
    )
  ) INTO v_ok;

  RETURN coalesce(v_ok, FALSE);
END;
$$;

-- 5. Ochrona kluczy RBAC i haseł w organization_settings przed modyfikacją przez nie-Superadminów
CREATE OR REPLACE FUNCTION public.protect_org_settings_rbac_keys()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_jwt_role TEXT := coalesce(current_setting('request.jwt.claims', true)::json ->> 'role', '');
BEGIN
  IF v_jwt_role = 'service_role' OR current_user = 'postgres' OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF (OLD.settings->'rbac_users_registry') IS DISTINCT FROM (NEW.settings->'rbac_users_registry')
       OR (OLD.settings->'rbac_deleted_users') IS DISTINCT FROM (NEW.settings->'rbac_deleted_users')
       OR (OLD.settings->'revoked_access') IS DISTINCT FROM (NEW.settings->'revoked_access')
       OR (OLD.settings->'access_users') IS DISTINCT FROM (NEW.settings->'access_users')
       OR (OLD.settings->'user_passwords') IS DISTINCT FROM (NEW.settings->'user_passwords') THEN
      RAISE EXCEPTION 'Tylko Superadministrator lub serwer może modyfikować uprawnienia RBAC i skróty haseł.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_org_settings_rbac_keys ON public.organization_settings;
CREATE TRIGGER trg_protect_org_settings_rbac_keys
  BEFORE UPDATE ON public.organization_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_org_settings_rbac_keys();

-- 6. Odbierz uprawnienia anon i narzuć ścisłe polityki RLS (TO authenticated) na tabelach wewnętrznych
DO $$
DECLARE
  v_table TEXT;
  v_pol RECORD;
  v_tables TEXT[] := ARRAY[
    'members',
    'attendance',
    'meeting_metadata',
    'organization_settings',
    'board_terms',
    'email_templates',
    'meetings',
    'research_projects'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', v_table);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', v_table);
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', v_table);

      FOR v_pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = v_table
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_pol.policyname, v_table);
      END LOOP;

      EXECUTE format(
        'CREATE POLICY "jwt_select_%s" ON public.%I FOR SELECT TO authenticated USING ((SELECT public.has_access_to_organization(organization_id)))',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "jwt_insert_%s" ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT public.can_write_organization(organization_id)))',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "jwt_update_%s" ON public.%I FOR UPDATE TO authenticated USING ((SELECT public.can_write_organization(organization_id))) WITH CHECK ((SELECT public.can_write_organization(organization_id)))',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "jwt_delete_%s" ON public.%I FOR DELETE TO authenticated USING ((SELECT public.can_write_organization(organization_id)))',
        v_table, v_table
      );
    END IF;
  END LOOP;
END $$;

-- 7. Tabela quarantine_submissions: anon MOŻE WYŁĄCZNIE INSERT (formularz rekrutacyjny), zero odczytu!
REVOKE SELECT, UPDATE, DELETE ON TABLE public.quarantine_submissions FROM anon;
GRANT INSERT ON TABLE public.quarantine_submissions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.quarantine_submissions TO authenticated;
ALTER TABLE public.quarantine_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quarantine_submissions FORCE ROW LEVEL SECURITY;

DO $$
DECLARE
  v_pol RECORD;
BEGIN
  FOR v_pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'quarantine_submissions'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.quarantine_submissions', v_pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "anon_insert_quarantine_submissions" ON public.quarantine_submissions
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    public.normalize_crm_org_id(organization_id) NOT IN ('', 'test')
    AND length(trim(coalesce(full_name, ''))) >= 2
    AND length(trim(coalesce(email, ''))) >= 5
  );

CREATE POLICY "jwt_select_quarantine_submissions" ON public.quarantine_submissions
  FOR SELECT TO authenticated
  USING ((SELECT public.has_access_to_organization(organization_id)));

CREATE POLICY "jwt_update_quarantine_submissions" ON public.quarantine_submissions
  FOR UPDATE TO authenticated
  USING ((SELECT public.can_write_organization(organization_id)))
  WITH CHECK ((SELECT public.can_write_organization(organization_id)));

CREATE POLICY "jwt_delete_quarantine_submissions" ON public.quarantine_submissions
  FOR DELETE TO authenticated
  USING ((SELECT public.can_write_organization(organization_id)));

-- 8. Tabela club_memberships: zero dostępu dla anon, zapis wyłącznie dla Superadmina
REVOKE ALL ON TABLE public.club_memberships FROM anon;
GRANT SELECT ON TABLE public.club_memberships TO authenticated;
ALTER TABLE public.club_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_memberships FORCE ROW LEVEL SECURITY;

DO $$
DECLARE
  v_pol RECORD;
BEGIN
  FOR v_pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'club_memberships'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.club_memberships', v_pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "jwt_select_club_memberships" ON public.club_memberships
  FOR SELECT TO authenticated
  USING (
    (SELECT public.is_super_admin())
    OR lower(trim(email::text)) = lower(trim(coalesce((SELECT auth.jwt() ->> 'email'), '')))
  );

CREATE POLICY "jwt_write_club_memberships" ON public.club_memberships
  FOR ALL TO authenticated
  USING ((SELECT public.is_super_admin()))
  WITH CHECK ((SELECT public.is_super_admin()));

-- 9. Tabele user_profiles i user_organization_access: zero dostępu dla anon
DO $$
DECLARE
  v_pol RECORD;
BEGIN
  IF to_regclass('public.user_profiles') IS NOT NULL THEN
    REVOKE ALL ON TABLE public.user_profiles FROM anon;
    GRANT SELECT ON TABLE public.user_profiles TO authenticated;
    ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.user_profiles FORCE ROW LEVEL SECURITY;

    FOR v_pol IN
      SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'user_profiles'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.user_profiles', v_pol.policyname);
    END LOOP;

    CREATE POLICY "jwt_select_user_profiles" ON public.user_profiles
      FOR SELECT TO authenticated
      USING (
        (SELECT public.is_super_admin())
        OR id::text = (SELECT auth.uid())::text
        OR auth_user_id = (SELECT auth.uid())
        OR lower(trim(email)) = lower(trim(coalesce((SELECT auth.jwt() ->> 'email'), '')))
      );

    CREATE POLICY "jwt_write_user_profiles" ON public.user_profiles
      FOR ALL TO authenticated
      USING ((SELECT public.is_super_admin()))
      WITH CHECK ((SELECT public.is_super_admin()));
  END IF;

  IF to_regclass('public.user_organization_access') IS NOT NULL THEN
    REVOKE ALL ON TABLE public.user_organization_access FROM anon;
    GRANT SELECT ON TABLE public.user_organization_access TO authenticated;
    ALTER TABLE public.user_organization_access ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.user_organization_access FORCE ROW LEVEL SECURITY;

    FOR v_pol IN
      SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'user_organization_access'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.user_organization_access', v_pol.policyname);
    END LOOP;

    CREATE POLICY "jwt_select_user_org_access" ON public.user_organization_access
      FOR SELECT TO authenticated
      USING (
        (SELECT public.is_super_admin())
        OR EXISTS (
          SELECT 1 FROM public.user_profiles up
          WHERE up.id = user_organization_access.user_id
            AND (
              up.id::text = (SELECT auth.uid())::text
              OR up.auth_user_id = (SELECT auth.uid())
              OR lower(trim(up.email)) = lower(trim(coalesce((SELECT auth.jwt() ->> 'email'), '')))
            )
        )
      );

    CREATE POLICY "jwt_write_user_org_access" ON public.user_organization_access
      FOR ALL TO authenticated
      USING ((SELECT public.is_super_admin()))
      WITH CHECK ((SELECT public.is_super_admin()));
  END IF;
END $$;

-- 10. Widok public.v_effective_access: wymuś security_invoker = true i odbierz dostęp anon
ALTER VIEW IF EXISTS public.v_effective_access SET (security_invoker = true);
REVOKE ALL ON public.v_effective_access FROM anon;
GRANT SELECT ON public.v_effective_access TO authenticated, service_role;

-- 11. Hardening funkcji RPC check_recruitment_candidate (usunięcie wycieku full_name i status!)
CREATE OR REPLACE FUNCTION public.check_recruitment_candidate(
  p_org_id TEXT,
  p_index TEXT,
  p_email TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_org TEXT := public.normalize_crm_org_id(p_org_id);
  v_clean_index TEXT := trim(coalesce(p_index, ''));
  v_clean_email TEXT := lower(trim(coalesce(p_email, '')));
BEGIN
  IF v_clean_org IN ('', 'test') THEN
    RETURN jsonb_build_object('exists', false);
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.members
    WHERE organization_id = v_clean_org
      AND (
        (length(v_clean_index) >= 4 AND trim(index_number) = v_clean_index)
        OR (length(v_clean_email) >= 5 AND lower(trim(email)) = v_clean_email)
      )
  ) THEN
    RETURN jsonb_build_object('exists', true, 'source', 'members');
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.quarantine_submissions
    WHERE organization_id = v_clean_org
      AND (
        (length(v_clean_index) >= 4 AND trim(index_number) = v_clean_index)
        OR (length(v_clean_email) >= 5 AND lower(trim(email)) = v_clean_email)
      )
  ) THEN
    RETURN jsonb_build_object('exists', true, 'source', 'quarantine');
  END IF;

  RETURN jsonb_build_object('exists', false);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_recruitment_candidate(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_recruitment_candidate(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- 12. Wąska funkcja RPC dla kroku 1 ekranu logowania (zastępuje publiczny odczyt organization_settings)
CREATE OR REPLACE FUNCTION public.check_login_email_authorized(p_email TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(trim(coalesce(p_email, '')));
  v_found BOOLEAN := FALSE;
BEGIN
  IF v_email = '' OR position('@' IN v_email) = 0 THEN
    RETURN jsonb_build_object('authorized', false);
  END IF;

  IF v_email = 'atomekb73@gmail.com' THEN
    RETURN jsonb_build_object('authorized', true);
  END IF;

  IF public.is_email_revoked_for_org(v_email, '') THEN
    RETURN jsonb_build_object('authorized', false, 'revoked', true);
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.club_memberships cm
    WHERE lower(trim(cm.email::text)) = v_email AND cm.active = TRUE
  ) INTO v_found;

  IF NOT v_found THEN
    SELECT EXISTS (
      SELECT 1 FROM public.organization_settings os
      WHERE (
        (jsonb_typeof(os.settings->'rbac_users_registry') = 'object'
          AND os.settings->'rbac_users_registry' ? v_email
          AND coalesce((os.settings->'rbac_users_registry'->v_email->>'isActive')::boolean, TRUE) = TRUE)
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(coalesce(os.settings->'access_users', '[]'::jsonb)) u
          WHERE lower(trim(coalesce(u->>'email', ''))) = v_email AND coalesce(u->>'active', 'true') <> 'false'
        )
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(coalesce(os.settings->'board', '[]'::jsonb)) b
          WHERE lower(trim(coalesce(b->>'memberEmail', b->>'email', ''))) = v_email AND coalesce((b->>'isActive')::boolean, TRUE) = TRUE
        )
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(coalesce(os.settings->'supervisors', '[]'::jsonb)) s
          WHERE lower(trim(coalesce(s->>'email', s->>'memberEmail', ''))) = v_email AND coalesce((s->>'isActive')::boolean, TRUE) = TRUE
        )
      )
    ) INTO v_found;
  END IF;

  RETURN jsonb_build_object('authorized', coalesce(v_found, FALSE));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_login_email_authorized(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_login_email_authorized(TEXT) TO anon, authenticated, service_role;

-- 13. Ogranicz funkcje pomocnicze i complete_rbac_password_change (brak EXECUTE dla PUBLIC/anon)
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.has_access_to_organization(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_access_to_organization(TEXT) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.can_write_organization(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_write_organization(TEXT) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.is_email_revoked_for_org(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_email_revoked_for_org(TEXT, TEXT) TO authenticated, service_role;

DO $$
BEGIN
  IF to_regprocedure('public.complete_rbac_password_change(text,text,text)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.complete_rbac_password_change(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.complete_rbac_password_change(TEXT, TEXT, TEXT) TO authenticated, service_role;
  END IF;
END $$;

-- 14. Odświeżenie cache schematu PostgREST
NOTIFY pgrst, 'reload schema';

COMMIT;
