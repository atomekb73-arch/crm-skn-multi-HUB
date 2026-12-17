import { createClient } from '@supabase/supabase-js'

const getEnv = (key) => {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
    return import.meta.env[key];
  }
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key];
  }
  return '';
};

const supabaseUrl = (
  getEnv('VITE_SUPABASE_URL') ||
  getEnv('NEXT_PUBLIC_SUPABASE_URL') ||
  getEnv('REACT_APP_SUPABASE_URL') ||
  ''
).trim();

const supabaseAnonKey = (
  getEnv('VITE_SUPABASE_ANON_KEY') ||
  getEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY') ||
  getEnv('REACT_APP_SUPABASE_ANON_KEY') ||
  ''
).trim();

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('[SupabaseClient] Brak skonfigurowanych zmiennych VITE_SUPABASE_URL lub VITE_SUPABASE_ANON_KEY w .env')
  throw new Error('Brak skonfigurowanych zmiennych środowiskowych Supabase w pliku .env')
}

/**
 * Sprawdza, czy podany ciąg znaków jest prawidłowym identyfikatorem UUID (wersje 1-5).
 * Zapobiega błędom składniowym PostgreSQL 22P02 i HTTP 400 przy zapytaniach .eq('id', ...).
 */
export function isValidUUID(str) {
  if (!str || typeof str !== 'string') return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str.trim());
}

/**
 * Zwraca aktualnie aktywny identyfikator organizacji (tenant) dla nagłówków RLS / telemetrii.
 */
export function getActiveTenantHeaderId() {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const id =
        localStorage.getItem('crm_skn_current_org_id') ||
        localStorage.getItem('crm_active_org_id') ||
        'skn_seksuologii';
      if (id === 'skn-template' || id === 'default' || id === 'skn-seksuologia') {
        return 'skn_seksuologii';
      }
      return id.trim();
    } catch {}
  }
  return 'skn_seksuologii';
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: {
    fetch: (url, options = {}) => {
      const headers = new Headers(options.headers || {});
      if (!headers.has('x-organization-id')) {
        headers.set('x-organization-id', getActiveTenantHeaderId());
      }
      return fetch(url, { ...options, headers });
    },
  },
})

const _orgClientsCache = new Map();

/**
 * Zwraca access_token aktywnej sesji Supabase Auth (JWT) albo null, gdy użytkownik nie ma jeszcze sesji serwerowej.
 */
async function getActiveAccessToken() {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

/**
 * Zwraca instancję klienta Supabase przypiętą do konkretnego tenanta (`x-organization-id`),
 * odporną na równoległe przełączanie organizacji oraz zapytania międzykołowe.
 */
export function getSupabaseForOrg(orgId) {
  const cleanOrg = !orgId || orgId === 'skn-template' || orgId === 'default' || orgId === 'skn-seksuologia'
    ? 'skn_seksuologii'
    : String(orgId).trim().toLowerCase();

  if (_orgClientsCache.has(cleanOrg)) {
    return _orgClientsCache.get(cleanOrg);
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        'x-organization-id': cleanOrg,
      },
      // Gdy istnieje sesja JWT Supabase Auth, każde zapytanie jest podpisane tokenem użytkownika (rola `authenticated`),
      // w przeciwnym razie zachowujemy dotychczasowy klucz anon (tryb przejściowy).
      fetch: async (url, options = {}) => {
        const headers = new Headers(options.headers || {});
        const token = await getActiveAccessToken();
        if (token) {
          headers.set('Authorization', `Bearer ${token}`);
        }
        return fetch(url, { ...options, headers });
      },
    },
  });

  _orgClientsCache.set(cleanOrg, client);
  return client;
}

/**
 * Pobiera wszystkie rekordy dla wskazanego tenanta (organization_id) z obsługą stronicowania powyżej limitu 1000 rekordów PostgREST.
 */
export async function fetchAllTenantRows(table, orgId, options = {}) {
  const cleanOrg = !orgId || orgId === 'skn-template' || orgId === 'default' ? 'skn_seksuologii' : String(orgId).trim().toLowerCase();
  const tenantClient = getSupabaseForOrg(cleanOrg);
  const pageSize = 1000;
  let from = 0;
  let allRows = [];
  const orderByCol = options.orderBy || 'id';

  while (true) {
    let query = tenantClient
      .from(table)
      .select(options.select || '*')
      .eq('organization_id', cleanOrg)
      .order(orderByCol, { ascending: options.ascending !== false });

    const { data, error } = await query.range(from, from + pageSize - 1);
    if (error) {
      return { data: allRows.length > 0 ? allRows : null, error };
    }
    if (!Array.isArray(data) || data.length === 0) {
      break;
    }
    allRows = allRows.concat(data);
    if (data.length < pageSize) {
      break;
    }
    from += pageSize;
  }

  return { data: allRows, error: null };
}
