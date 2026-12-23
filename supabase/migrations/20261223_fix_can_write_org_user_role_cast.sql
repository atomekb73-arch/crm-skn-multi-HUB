-- ============================================================================
-- Naprawa błędu: COALESCE types text and user_role cannot be matched
-- w funkcji RLS public.can_write_organization(TEXT)
-- (up.role ma typ ENUM user_role, a uoa.role ma typ TEXT -> jawne rzutowanie ::text)
-- ============================================================================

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
      AND upper(coalesce(cm.role::text, '')) IN ('SUPER_ADMIN', 'ADMIN', 'CLUB_ADMIN', 'COORDINATOR', 'BOARD', 'ZARZAD')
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
