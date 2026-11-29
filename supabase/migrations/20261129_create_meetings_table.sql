-- ==============================================================================
-- MIGRACJA: DEDYKOWANA TABELA MEETINGS DLA SSOT W SUPABASE
-- Data: 2026-11-29
-- Projekt: crm-skn-multi-HUB
-- Opis:
--   1. Tworzy dedykowaną tabelę `public.meetings` dla spotkań dodawanych ręcznie w CRM.
--   2. Definiuje pełny zestaw kolumn (identyfikator, kod, organizacja, daty, prelegent, forma).
--   3. Włącza i wymusza Row Level Security (RLS) z izolacją dla każdego koła naukowego (organization_id).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.meetings (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  meeting_date DATE NOT NULL,
  start_date DATE,
  end_date DATE,
  time TEXT DEFAULT '18:00 - 19:30',
  formatted_date TEXT,
  speaker TEXT DEFAULT 'Prelegent / Zarząd Koła',
  event_mode TEXT DEFAULT 'stacjonarnie',
  forma TEXT DEFAULT 'Stacjonarnie',
  days_count INTEGER DEFAULT 1,
  meeting_type TEXT DEFAULT 'mandatory',
  academic_year TEXT,
  academic_year_short TEXT,
  is_custom BOOLEAN DEFAULT TRUE,
  total_participants INTEGER DEFAULT 0,
  co_organizers JSONB DEFAULT '[]'::jsonb,
  custom_payload JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_meetings_org_code UNIQUE (organization_id, code)
);

-- Indeksy przyspieszające wyszukiwanie i sortowanie spotkań
CREATE INDEX IF NOT EXISTS idx_meetings_org_id ON public.meetings (organization_id);
CREATE INDEX IF NOT EXISTS idx_meetings_date ON public.meetings (organization_id, meeting_date);
CREATE INDEX IF NOT EXISTS idx_meetings_code ON public.meetings (organization_id, code);

-- Uprawnienia dla ról Supabase (anon, authenticated, service_role)
GRANT ALL ON TABLE public.meetings TO anon, authenticated, service_role;

-- Konfiguracja i wymuszenie Row Level Security (RLS)
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings FORCE ROW LEVEL SECURITY;

-- Usunięcie starych polityk, jeśli istniały
DROP POLICY IF EXISTS "Scoped select meetings" ON public.meetings;
DROP POLICY IF EXISTS "Scoped insert meetings" ON public.meetings;
DROP POLICY IF EXISTS "Scoped update meetings" ON public.meetings;
DROP POLICY IF EXISTS "Scoped delete meetings" ON public.meetings;

-- 1. SELECT: dostęp do spotkań dla danego tenanta
CREATE POLICY "Scoped select meetings" ON public.meetings
  FOR SELECT TO anon, authenticated, service_role
  USING (
    organization_id IS NOT NULL 
    AND (
      public.current_tenant_org_id() IS NULL 
      OR organization_id = public.current_tenant_org_id()
    )
  );

-- 2. INSERT: zapis nowego spotkania z poprawnym organization_id
CREATE POLICY "Scoped insert meetings" ON public.meetings
  FOR INSERT TO anon, authenticated, service_role
  WITH CHECK (
    organization_id IS NOT NULL 
    AND (
      public.current_tenant_org_id() IS NULL 
      OR organization_id = public.current_tenant_org_id()
    )
  );

-- 3. UPDATE: edycja istniejącego spotkania w ramach tenanta
CREATE POLICY "Scoped update meetings" ON public.meetings
  FOR UPDATE TO anon, authenticated, service_role
  USING (
    organization_id IS NOT NULL 
    AND (
      public.current_tenant_org_id() IS NULL 
      OR organization_id = public.current_tenant_org_id()
    )
  )
  WITH CHECK (
    organization_id IS NOT NULL 
    AND (
      public.current_tenant_org_id() IS NULL 
      OR organization_id = public.current_tenant_org_id()
    )
  );

-- 4. DELETE: usuwanie spotkania z tenanta
CREATE POLICY "Scoped delete meetings" ON public.meetings
  FOR DELETE TO anon, authenticated, service_role
  USING (
    organization_id IS NOT NULL 
    AND (
      public.current_tenant_org_id() IS NULL 
      OR organization_id = public.current_tenant_org_id()
    )
  );
