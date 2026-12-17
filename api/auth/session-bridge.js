import { createClient } from '@supabase/supabase-js';
import { verifyPassword } from '../../src/utils/crypto.js';

const GLOBAL_SUPERADMIN_EMAIL = 'atomekb73@gmail.com';
const DEFAULT_PRODUCTION_ORIGINS = [
  'https://crm-skn-multi-hub.vercel.app',
];

const PRODUCTION_CLUB_IDS = [
  'biuro_dziekana',
  'samorzad_studencki',
  'wydarzenia_ogolne',
  'skn_psychologii_klinicznej',
  'skn_psychotraumatologii',
  'skn_psychoterapii',
  'skn_psychologii_kryminalnej',
  'uzaleznienia',
  'skn_spolecznej_ewolucyjnej',
  'psychoonkologia',
  'skn_psychofizjologii',
  'skn_zdrowia_srodowiska',
  'skn_seksuologii',
  'skn_rozwoju_dzieci',
  'skn_krytycznego_myslenia',
  'skn_reklamy_pr',
  'skn_startupow',
  'skn_dzieci_i_mlodziezy',
];

function normalizeOrgId(raw) {
  if (!raw) return '';
  const cleaned = String(raw).trim().toLowerCase();
  if (!cleaned) return '';
  if (['skn-template', 'default', 'skn-seksuologia', 'skn-seksuologii'].includes(cleaned)) {
    return 'skn_seksuologii';
  }
  if (['skn-uzaleznien', 'skn-zachowan-ryzykownych', 'skn-psychologii-zachowan-ryzykownych', 'skn_uzaleznienia', 'skn-uzaleznienia'].includes(cleaned)) {
    return 'uzaleznienia';
  }
  if (['skn-psychoonkologii', 'skn_psychoonkologii', 'skn-psychoonkologia'].includes(cleaned)) {
    return 'psychoonkologia';
  }
  if (['skn_pdim', 'skn-pdim', 'pdim', 'skn-dzieci-i-mlodziezy'].includes(cleaned)) {
    return 'skn_dzieci_i_mlodziezy';
  }
  return cleaned;
}

function getAllowedOriginsSet() {
  const allowed = new Set(DEFAULT_PRODUCTION_ORIGINS);
  const vercelEnvHosts = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  for (const host of vercelEnvHosts) {
    const cleanHost = String(host || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (cleanHost) {
      allowed.add(`https://${cleanHost}`);
    }
  }
  const extra = String(process.env.CRM_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const raw of extra) {
    try {
      allowed.add(new URL(raw).origin.toLowerCase());
    } catch {
      // Ignoruj niepoprawnie sformatowane wpisy
    }
  }
  return allowed;
}

function applyCors(req, res) {
  const rawOrigin = String(req.headers?.origin || '').trim();
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (!rawOrigin) {
    return { allowed: true };
  }

  let parsed;
  try {
    parsed = new URL(rawOrigin);
  } catch {
    return { allowed: false };
  }

  const normalizedOrigin = parsed.origin.toLowerCase();
  const allowedSet = getAllowedOriginsSet();
  const reqHost = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const isVercelProduction = String(process.env.VERCEL_ENV || '').trim().toLowerCase() === 'production';

  const isAllowed =
    allowedSet.has(normalizedOrigin) ||
    (parsed.protocol === 'https:' && reqHost && parsed.host.toLowerCase() === reqHost) ||
    (!isVercelProduction &&
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'));

  if (isAllowed) {
    res.setHeader('Access-Control-Allow-Origin', parsed.origin);
  }
  return { allowed: isAllowed };
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

function getSupabaseAdminClient() {
  const url = (
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey) {
    return null;
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Weryfikuje po stronie serwera skrót hasła i aktywne uprawnienia użytkownika w bazie CRM,
 * a po pozytywnej weryfikacji automatycznie zakłada lub synchronizuje jego konto w Supabase Auth (`auth.users`).
 * Dzięki temu obecni użytkownicy CRM płynnie przechodzą na sesje JWT Supabase Auth bez utraty dostępu.
 */
export default async function handler(req, res) {
  const cors = applyCors(req, res);
  if (!cors.allowed) {
    return res.status(403).json({ error: 'Niedozwolone źródło żądania (polityka CORS).' });
  }

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metoda niedozwolona.' });
  }

  const adminClient = getSupabaseAdminClient();
  if (!adminClient) {
    return res.status(503).json({
      provisioned: false,
      serviceRoleConfigured: false,
      error: 'Brak skonfigurowanego klucza SUPABASE_SERVICE_ROLE_KEY na serwerze.',
    });
  }

  const body = parseBody(req);
  const cleanEmail = String(body.email || '').trim().toLowerCase();
  const cleanPassword = String(body.password || '').trim();

  if (!cleanEmail || !cleanPassword || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Nieprawidłowe dane uwierzytelniające.' });
  }

  if (cleanPassword.length < 8) {
    return res.status(401).json({ error: 'Nieprawidłowe dane uwierzytelniające.' });
  }

  const isSuperadmin = cleanEmail === GLOBAL_SUPERADMIN_EMAIL;

  try {
    // 1. Odczytaj profil z user_profiles (jeśli tabela istnieje) oraz ustawienia kół z organization_settings
    const [{ data: profileRow }, { data: orgSettingsRows }, { data: membershipRows }] = await Promise.all([
      adminClient
        .from('user_profiles')
        .select('id, auth_user_id, email, name, role, password_hash, must_change_password, is_active')
        .ilike('email', cleanEmail)
        .maybeSingle()
        .then((r) => r)
        .catch(() => ({ data: null })),
      adminClient
        .from('organization_settings')
        .select('organization_id, settings')
        .then((r) => r)
        .catch(() => ({ data: [] })),
      adminClient
        .from('club_memberships')
        .select('club_id, email, member_name, role, active')
        .eq('active', true)
        .ilike('email', cleanEmail)
        .then((r) => r)
        .catch(() => ({ data: [] })),
    ]);

    if (!isSuperadmin && profileRow && profileRow.is_active === false) {
      return res.status(403).json({ error: 'Konto zostało zablokowane przez Superadministratora.' });
    }

    const candidateHashes = [];
    if (profileRow?.password_hash) {
      candidateHashes.push(profileRow.password_hash);
    }

    const clubsSet = new Set();
    let inferredRole = isSuperadmin ? 'superadmin' : (profileRow?.role || 'user');
    let displayName = isSuperadmin
      ? 'Tomasz Bratkowski (Superadmin)'
      : (profileRow?.name || '');
    let isGloballyDeleted = false;
    let mustChangePassword = isSuperadmin ? false : Boolean(profileRow?.must_change_password);
    const revokedOrgs = new Set();

    for (const row of orgSettingsRows || []) {
      const orgId = normalizeOrgId(row?.organization_id);
      if (!orgId || orgId === 'test') continue;
      const s = row?.settings && typeof row.settings === 'object' ? row.settings : {};

      if (!isSuperadmin && s.rbac_deleted_users?.[cleanEmail]?.deleted) {
        isGloballyDeleted = true;
      }

      if (!isSuperadmin && s.revoked_access?.[cleanEmail]?.active === false) {
        revokedOrgs.add(orgId);
      }

      if (s.user_passwords && typeof s.user_passwords === 'object') {
        const pwKey = Object.keys(s.user_passwords).find(
          (k) => String(k || '').trim().toLowerCase() === cleanEmail
        );
        if (pwKey && s.user_passwords[pwKey]) {
          candidateHashes.push(s.user_passwords[pwKey]);
        }
      }

      const regEntry = s.rbac_users_registry?.[cleanEmail];
      if (regEntry) {
        if (!isSuperadmin && regEntry.isActive === false) {
          isGloballyDeleted = true;
        }
        if (regEntry.passwordHash) {
          candidateHashes.push(regEntry.passwordHash);
        }
        if (!displayName && regEntry.name) {
          displayName = regEntry.name;
        }
        if (!isSuperadmin && regEntry.role === 'admin') {
          inferredRole = 'admin';
        }
        if (!isSuperadmin && regEntry.mustChangePassword === true) {
          mustChangePassword = true;
        }
        for (const c of Array.isArray(regEntry.clubs) ? regEntry.clubs : []) {
          const normC = normalizeOrgId(c);
          if (normC && PRODUCTION_CLUB_IDS.includes(normC)) {
            clubsSet.add(normC);
          }
        }
      }

      if (!isSuperadmin && s.user_first_login_status?.[cleanEmail] === true) {
        mustChangePassword = true;
      }

      for (const b of Array.isArray(s.board) ? s.board : []) {
        const bEmail = String(b?.memberEmail || b?.email || '').trim().toLowerCase();
        if (bEmail === cleanEmail && b?.isActive !== false && !b?.accessRevoked) {
          if (PRODUCTION_CLUB_IDS.includes(orgId)) clubsSet.add(orgId);
          if (!displayName) displayName = b.memberName || b.name || b.fullName || '';
          const rStr = String(b.roleName || b.role || '').toLowerCase();
          if (!isSuperadmin && (rStr.includes('przewodnicz') || rStr.includes('sekretarz') || rStr.includes('admin'))) {
            inferredRole = 'admin';
          }
        }
      }

      for (const au of Array.isArray(s.access_users) ? s.access_users : []) {
        const auEmail = String(au?.email || '').trim().toLowerCase();
        if (auEmail === cleanEmail && au?.active !== false && au?.status !== 'revoked') {
          if (PRODUCTION_CLUB_IDS.includes(orgId)) clubsSet.add(orgId);
          if (!displayName) displayName = au.name || '';
          if (!isSuperadmin && (au.rbacRole === 'admin' || au.role_code === 'CLUB_ADMIN' || au.role === 'ADMIN')) {
            inferredRole = 'admin';
          }
        }
      }

      for (const sup of Array.isArray(s.supervisors) ? s.supervisors : []) {
        const supEmail = String(sup?.email || sup?.memberEmail || '').trim().toLowerCase();
        if (supEmail === cleanEmail && sup?.isActive !== false && !sup?.accessRevoked) {
          if (PRODUCTION_CLUB_IDS.includes(orgId)) clubsSet.add(orgId);
          if (!displayName) displayName = sup.fullName || sup.name || '';
        }
      }
    }

    for (const m of membershipRows || []) {
      const mOrg = normalizeOrgId(m?.club_id);
      if (mOrg && PRODUCTION_CLUB_IDS.includes(mOrg) && !revokedOrgs.has(mOrg)) {
        clubsSet.add(mOrg);
        if (!displayName && m.member_name) displayName = m.member_name;
        if (!isSuperadmin && ['admin', 'club_admin', 'board', 'zarzad'].includes(String(m.role || '').toLowerCase())) {
          inferredRole = 'admin';
        }
      }
    }

    for (const rev of revokedOrgs) {
      clubsSet.delete(rev);
    }

    if (!isSuperadmin && (isGloballyDeleted || clubsSet.size === 0)) {
      return res.status(401).json({ error: 'Nieprawidłowe dane uwierzytelniające.' });
    }

    // 2. Kryptograficzna weryfikacja hasła po stronie serwera
    let passwordVerified = false;
    for (const hash of candidateHashes) {
      if (hash && String(hash).startsWith('sha256$')) {
        const ok = await verifyPassword(cleanPassword, hash, cleanEmail);
        if (ok) {
          passwordVerified = true;
          break;
        }
      }
    }

    // Dodatkowy fallback zmiennej serwerowej wyłącznie dla konta Superadministratora
    const serverAdminPassword = String(
      process.env.CRM_ADMIN_PASSWORD || process.env.VITE_ADMIN_PASSWORD || ''
    ).trim();
    if (!passwordVerified && isSuperadmin && serverAdminPassword.length >= 8 && cleanPassword === serverAdminPassword) {
      passwordVerified = true;
    }

    if (!passwordVerified) {
      return res.status(401).json({ error: 'Nieprawidłowe dane uwierzytelniające.' });
    }

    // 3. Utwórz lub zsynchronizuj rekord użytkownika w Supabase Auth (auth.users)
    const effectiveClubs = isSuperadmin ? ['*'] : Array.from(clubsSet);
    const effectiveName = displayName || cleanEmail.split('@')[0];
    let authUserId = profileRow?.auth_user_id || null;

    if (!authUserId) {
      const { data: createdAuth, error: createErr } = await adminClient.auth.admin.createUser({
        email: cleanEmail,
        password: cleanPassword,
        email_confirm: true,
        app_metadata: {
          role: inferredRole,
          clubs: effectiveClubs,
        },
        user_metadata: {
          name: effectiveName,
          must_change_password: mustChangePassword,
        },
      });

      if (!createErr && createdAuth?.user?.id) {
        authUserId = createdAuth.user.id;
      } else if (createErr && /already|exists|registered/i.test(createErr.message || '')) {
        const { data: listData } = await adminClient.auth.admin.listUsers({ perPage: 1000 });
        const matched = (listData?.users || []).find(
          (u) => String(u.email || '').trim().toLowerCase() === cleanEmail
        );
        if (matched?.id) {
          authUserId = matched.id;
          await adminClient.auth.admin.updateUserById(authUserId, {
            password: cleanPassword,
            email_confirm: true,
            ban_duration: 'none',
            app_metadata: {
              role: inferredRole,
              clubs: effectiveClubs,
            },
            user_metadata: {
              name: effectiveName,
              must_change_password: mustChangePassword,
            },
          });
        }
      }
    } else {
      await adminClient.auth.admin.updateUserById(authUserId, {
        password: cleanPassword,
        email_confirm: true,
        ban_duration: 'none',
        app_metadata: {
          role: inferredRole,
          clubs: effectiveClubs,
        },
        user_metadata: {
          name: effectiveName,
          must_change_password: mustChangePassword,
        },
      });
    }

    if (profileRow?.id && authUserId && profileRow.auth_user_id !== authUserId) {
      await adminClient
        .from('user_profiles')
        .update({ auth_user_id: authUserId, updated_at: new Date().toISOString() })
        .eq('id', profileRow.id)
        .catch(() => {});
    }

    return res.status(200).json({
      provisioned: Boolean(authUserId),
      serviceRoleConfigured: true,
      mustChangePassword,
    });
  } catch (err) {
    console.error('[api/auth/session-bridge] Error:', err);
    return res.status(500).json({ error: 'Wewnętrzny błąd serwera uwierzytelniania.' });
  }
}
