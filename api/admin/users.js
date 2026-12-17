import { randomInt } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { hashPassword } from '../../src/utils/crypto.js';

const GLOBAL_SUPERADMIN_EMAIL = 'atomekb73@gmail.com';

const TEMP_PWD_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const TEMP_PWD_LOWER = 'abcdefghijkmnopqrstuvwxyz';
const TEMP_PWD_DIGITS = '23456789';
const TEMP_PWD_SPECIAL = '!@#$%*';
const TEMP_PWD_ALL = TEMP_PWD_UPPER + TEMP_PWD_LOWER + TEMP_PWD_DIGITS;

function pickRandomChar(alphabet) {
  return alphabet[randomInt(0, alphabet.length)];
}

/**
 * Generuje kryptograficznie losowe, jednorazowe hasło tymczasowe (CSPRNG)
 * zawierające wielkie i małe litery, cyfry oraz znak specjalny (bez znaków mylących 0/O/1/l/I).
 */
export function generateTemporaryPassword() {
  const chars = [
    pickRandomChar(TEMP_PWD_UPPER),
    pickRandomChar(TEMP_PWD_LOWER),
    pickRandomChar(TEMP_PWD_DIGITS),
    pickRandomChar(TEMP_PWD_SPECIAL),
  ];
  for (let i = 0; i < 10; i += 1) {
    chars.push(pickRandomChar(TEMP_PWD_ALL));
  }
  // Tasowanie algorytmem Fisher-Yates z użyciem CSPRNG (randomInt)
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return `${chars.slice(0, 5).join('')}-${chars.slice(5, 10).join('')}-${chars.slice(10).join('')}`;
}

/**
 * Zwraca hasło startowe z tajnej zmiennej serwerowej CRM_STARTER_PASSWORD (jeśli ustawiona, min. 8 znaków)
 * lub generuje unikalne, kryptograficznie losowe hasło jednorazowe. Brak jakichkolwiek haseł zaszytych w kodzie.
 */
export function resolveStarterPassword() {
  const configured = String(process.env.CRM_STARTER_PASSWORD || '').trim();
  if (configured.length >= 8) {
    return configured;
  }
  return generateTemporaryPassword();
}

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
const ACTIVE_CRM_ORGS = ['skn_seksuologii', 'uzaleznienia', 'psychoonkologia', 'skn_dzieci_i_mlodziezy'];
const VALID_ROLES = ['superadmin', 'admin', 'user'];

function normalizeOrgId(raw) {
  if (!raw) return '';
  const cleaned = String(raw).trim().toLowerCase();
  if (!cleaned) return '';
  if (
    cleaned === 'skn-template' ||
    cleaned === 'default' ||
    cleaned === 'skn-seksuologia' ||
    cleaned === 'skn-seksuologii'
  ) {
    return 'skn_seksuologii';
  }
  if (
    cleaned === 'skn-uzaleznien' ||
    cleaned === 'skn-zachowan-ryzykownych' ||
    cleaned === 'skn-psychologii-zachowan-ryzykownych'
  ) {
    return 'uzaleznienia';
  }
  if (cleaned === 'skn-psychoonkologii') {
    return 'psychoonkologia';
  }
  return cleaned;
}

function normalizeRbacRole(rawRole, email = '') {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail === GLOBAL_SUPERADMIN_EMAIL) return 'superadmin';
  const r = String(rawRole || '').trim().toLowerCase();
  if (['admin', 'club_admin', 'board', 'zarzad', 'coordinator'].includes(r)) {
    return 'admin';
  }
  return 'user';
}

function sanitizeClubs(rawClubs, email = '') {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail === GLOBAL_SUPERADMIN_EMAIL) {
    return ['*'];
  }
  const list = Array.isArray(rawClubs) ? rawClubs : [];
  const valid = new Set();
  for (const club of list) {
    const norm = normalizeOrgId(club);
    if (norm && norm !== 'test' && norm !== '*' && PRODUCTION_CLUB_IDS.includes(norm)) {
      valid.add(norm);
    }
  }
  return Array.from(valid);
}

const DEFAULT_PRODUCTION_ORIGINS = [
  'https://crm-skn-multi-hub.vercel.app',
];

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
      // Ignoruj niepoprawnie sformatowane wpisy w zmiennej środowiskowej
    }
  }

  return allowed;
}

function evaluateOrigin(req) {
  const rawOrigin = String(req.headers?.origin || '').trim();
  if (!rawOrigin) {
    // Żądanie same-origin bez nagłówka Origin (brak nagłówka Access-Control-Allow-Origin)
    return { allowed: true, allowOriginHeader: null };
  }

  let parsed;
  try {
    parsed = new URL(rawOrigin);
  } catch {
    return { allowed: false, allowOriginHeader: null };
  }

  const normalizedOrigin = parsed.origin.toLowerCase();
  const allowedSet = getAllowedOriginsSet();

  if (allowedSet.has(normalizedOrigin)) {
    return { allowed: true, allowOriginHeader: parsed.origin };
  }

  // Dopasowanie same-host po HTTPS (dla własnej domeny podpiętej do tego projektu Vercel)
  const reqHost = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (parsed.protocol === 'https:' && reqHost && parsed.host.toLowerCase() === reqHost) {
    return { allowed: true, allowOriginHeader: parsed.origin };
  }

  // Środowisko lokalne (wyłącznie poza produkcją Vercel, ścisłe porównanie hostname)
  const isVercelProduction = String(process.env.VERCEL_ENV || '').trim().toLowerCase() === 'production';
  if (
    !isVercelProduction &&
    (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  ) {
    return { allowed: true, allowOriginHeader: parsed.origin };
  }

  return { allowed: false, allowOriginHeader: null };
}

function applyCors(req, res) {
  const { allowed, allowOriginHeader } = evaluateOrigin(req);

  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (allowed && allowOriginHeader) {
    res.setHeader('Access-Control-Allow-Origin', allowOriginHeader);
  }

  return { allowed };
}

function getSupabaseClients() {
  const url = (
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!url || (!serviceKey && !anonKey)) {
    return { adminClient: null, anonClient: null, hasServiceRole: false };
  }

  const adminClient = serviceKey
    ? createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

  const anonClient = anonKey
    ? createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

  return { adminClient, anonClient, hasServiceRole: Boolean(serviceKey) };
}

async function authorizeSuperadmin(req, client) {
  if (!client) {
    return {
      ok: false,
      status: 500,
      error: 'Brak konfiguracji klienta Supabase do weryfikacji sesji.',
    };
  }

  const authHeader = String(req.headers?.authorization || '').trim();
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'Wymagane uwierzytelnienie: brak tokenu sesji Bearer (JWT).',
    };
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'Wymagane uwierzytelnienie: pusty token sesji Bearer (JWT).',
    };
  }

  try {
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user?.email) {
      return {
        ok: false,
        status: 401,
        error: 'Nieprawidłowy lub wygasły token sesji administratora.',
      };
    }

    const jwtEmail = String(data.user.email).trim().toLowerCase();
    if (jwtEmail !== GLOBAL_SUPERADMIN_EMAIL) {
      return {
        ok: false,
        status: 403,
        error: 'Brak uprawnień: Panel Administratora RBAC jest dostępny wyłącznie dla Superadministratora.',
      };
    }

    return { ok: true, email: jwtEmail, authUserId: data.user.id || null };
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'Błąd weryfikacji sesji administratora.',
    };
  }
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

async function syncMembershipAndSettings(
  client,
  hasServiceRole,
  { email, name, role, clubs, isActive, resetStarterPassword, starterHash = null, isDeleted = false }
) {
  if (!client || !email) return;
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail === GLOBAL_SUPERADMIN_EMAIL) return;

  const isClubAdmin = role === 'admin';
  const legacyRole = isClubAdmin ? 'CLUB_ADMIN' : 'VIEWER';
  const legacyRoleLabel = isClubAdmin ? 'Administrator koła' : 'Członek zarządu (Odczyt)';
  const nowIso = new Date().toISOString();

  // 1. Synchronizacja club_memberships (tylko gdy skonfigurowany jest SUPABASE_SERVICE_ROLE_KEY, bo anon ma REVOKE na zapis)
  if (hasServiceRole) {
    for (const clubId of PRODUCTION_CLUB_IDS) {
      const assigned = clubs.includes(clubId);
      const shouldBeActive = Boolean(isActive && assigned);

      const { data: existingRows } = await client
        .from('club_memberships')
        .select('id, active')
        .eq('club_id', clubId)
        .ilike('email', cleanEmail)
        .limit(1);

      if (existingRows && existingRows.length > 0) {
        await client
          .from('club_memberships')
          .update({
            member_name: name || cleanEmail.split('@')[0],
            role: legacyRole,
            role_label: legacyRoleLabel,
            active: shouldBeActive,
            source: 'rbac_admin_panel',
            granted_by: GLOBAL_SUPERADMIN_EMAIL,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingRows[0].id);
      } else if (assigned && isActive) {
        await client.from('club_memberships').insert({
          club_id: clubId,
          email: cleanEmail,
          member_name: name || cleanEmail.split('@')[0],
          role: legacyRole,
          role_label: legacyRoleLabel,
          source: 'rbac_admin_panel',
          active: true,
          granted_by: GLOBAL_SUPERADMIN_EMAIL,
          updated_at: new Date().toISOString(),
        });
      }
    }
  }

  // 2. Synchronizacja organization_settings (kolumna JSONB settings)
  for (const clubId of ACTIVE_CRM_ORGS) {
    const assigned = clubs.includes(clubId);
    const { data: rows } = await client
      .from('organization_settings')
      .select('id, organization_id, settings')
      .eq('organization_id', clubId)
      .limit(1);

    const row = rows?.[0] || null;
    const currentSettings = row?.settings && typeof row.settings === 'object' ? { ...row.settings } : {};

    const existingAccess = Array.isArray(currentSettings.access_users)
      ? currentSettings.access_users
      : [];
    const filteredAccess = existingAccess.filter(
      (u) => String(u?.email || '').trim().toLowerCase() !== cleanEmail
    );
    if (assigned && isActive) {
      filteredAccess.push({
        id: cleanEmail,
        email: cleanEmail,
        name: name || cleanEmail.split('@')[0],
        role: isClubAdmin ? 'Administrator koła' : 'Członek zarządu (Odczyt)',
        role_code: isClubAdmin ? 'CLUB_ADMIN' : 'VIEWER',
        rbacRole: role,
        addedAt: new Date().toISOString(),
      });
    }
    currentSettings.access_users = filteredAccess;

    if (resetStarterPassword && assigned) {
      currentSettings.user_first_login_status = {
        ...(currentSettings.user_first_login_status || {}),
        [cleanEmail]: true,
      };
      const pwdMap =
        currentSettings.user_passwords && typeof currentSettings.user_passwords === 'object'
          ? { ...currentSettings.user_passwords }
          : {};
      if (starterHash) {
        pwdMap[cleanEmail] = starterHash;
      } else {
        delete pwdMap[cleanEmail];
      }
      currentSettings.user_passwords = pwdMap;
    }

    // Synchronizuj revoked_access dla spójności z macierzą Kill Switch
    const revokedMap =
      currentSettings.revoked_access && typeof currentSettings.revoked_access === 'object' && !Array.isArray(currentSettings.revoked_access)
        ? { ...currentSettings.revoked_access }
        : {};
    if (assigned && isActive && !isDeleted) {
      delete revokedMap[cleanEmail];
    } else {
      revokedMap[cleanEmail] = {
        email: cleanEmail,
        name: name || cleanEmail.split('@')[0],
        active: false,
        revokedAt: nowIso,
        revokedBy: GLOBAL_SUPERADMIN_EMAIL,
        reason: isDeleted ? 'RBAC_DELETED' : 'RBAC_UNASSIGNED',
      };
    }
    currentSettings.revoked_access = revokedMap;

    // Synchronizuj główny rejestr RBAC w kole hostującym (skn_seksuologii)
    if (clubId === 'skn_seksuologii') {
      const registry =
        currentSettings.rbac_users_registry && typeof currentSettings.rbac_users_registry === 'object'
          ? { ...currentSettings.rbac_users_registry }
          : {};
      const deletedMap =
        currentSettings.rbac_deleted_users && typeof currentSettings.rbac_deleted_users === 'object' && !Array.isArray(currentSettings.rbac_deleted_users)
          ? { ...currentSettings.rbac_deleted_users }
          : {};

      if (isDeleted) {
        delete registry[cleanEmail];
        deletedMap[cleanEmail] = {
          email: cleanEmail,
          deleted: true,
          deletedAt: nowIso,
          deletedBy: GLOBAL_SUPERADMIN_EMAIL,
        };
      } else {
        delete deletedMap[cleanEmail];
        const prevEntry = registry[cleanEmail] || {};
        registry[cleanEmail] = {
          ...prevEntry,
          id: prevEntry.id || `rbac-${cleanEmail}`,
          email: cleanEmail,
          name: name || prevEntry.name || cleanEmail.split('@')[0],
          role,
          clubs,
          isActive: Boolean(isActive && clubs.length > 0),
          ...(starterHash ? { passwordHash: starterHash } : {}),
          mustChangePassword: resetStarterPassword
            ? true
            : prevEntry.mustChangePassword !== undefined
              ? Boolean(prevEntry.mustChangePassword)
              : false,
          updatedAt: nowIso,
          updatedBy: GLOBAL_SUPERADMIN_EMAIL,
        };
      }

      currentSettings.rbac_users_registry = registry;
      currentSettings.rbac_deleted_users = deletedMap;
    }

    if (row?.id) {
      await client
        .from('organization_settings')
        .update({ settings: currentSettings, updated_at: nowIso })
        .eq('id', row.id);
    }
  }
}

async function listUsers(client, hasServiceRole) {
  let dbTablesReady = true;
  const usersMap = new Map();

  // 1. Pobierz z user_profiles + user_organization_access (jeśli migracja została uruchomiona)
  const { data: profiles, error: profilesError } = await client
    .from('user_profiles')
    .select('id, auth_user_id, email, name, role, must_change_password, is_active, created_at, updated_at, last_login_at')
    .order('created_at', { ascending: true });

  if (profilesError) {
    dbTablesReady = false;
  } else {
    const { data: orgAccess } = await client
      .from('user_organization_access')
      .select('user_id, organization_id, role');

    const clubsByUserId = new Map();
    for (const row of orgAccess || []) {
      const uid = row.user_id;
      const orgId = row.organization_id === '*' ? '*' : normalizeOrgId(row.organization_id);
      if (!orgId || orgId === 'test') continue;
      if (!clubsByUserId.has(uid)) clubsByUserId.set(uid, new Set());
      clubsByUserId.get(uid).add(orgId);
    }

    for (const p of profiles || []) {
      const email = String(p.email || '').trim().toLowerCase();
      if (!email) continue;
      const isProtected = email === GLOBAL_SUPERADMIN_EMAIL;
      const rawClubs = Array.from(clubsByUserId.get(p.id) || []);
      const clubs = isProtected
        ? ['*']
        : rawClubs.filter((c) => PRODUCTION_CLUB_IDS.includes(c));

      usersMap.set(email, {
        id: p.id,
        authUserId: p.auth_user_id || null,
        email,
        name: p.name || (isProtected ? 'Tomasz Bratkowski (Superadmin)' : email.split('@')[0]),
        role: isProtected ? 'superadmin' : normalizeRbacRole(p.role, email),
        mustChangePassword: isProtected ? false : Boolean(p.must_change_password),
        isActive: isProtected ? true : p.is_active !== false,
        clubs,
        isProtected,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
        lastLoginAt: p.last_login_at,
        source: 'user_profiles',
      });
    }
  }

  // 2. Uzupełnij o użytkowników z organization_settings (board, supervisors, access_users, rbac_users_registry)
  const { data: orgSettingsRows } = await client
    .from('organization_settings')
    .select('organization_id, settings');

  const revokedByOrg = new Map();
  const deletedEmails = new Set();

  for (const row of orgSettingsRows || []) {
    const orgId = normalizeOrgId(row.organization_id);
    const s = row.settings && typeof row.settings === 'object' ? row.settings : {};
    if (s.rbac_deleted_users) {
      for (const [em, del] of Object.entries(s.rbac_deleted_users)) {
        if (del?.deleted) deletedEmails.add(em.toLowerCase().trim());
      }
    }
    const revSet = new Set();
    if (s.revoked_access) {
      for (const [em, rev] of Object.entries(s.revoked_access)) {
        if (rev?.active === false) revSet.add(em.toLowerCase().trim());
      }
    }
    revokedByOrg.set(orgId, revSet);
  }

  const ensureApiUser = (rawEmail, fallbackName = '', defaultRole = 'user') => {
    const email = String(rawEmail || '').trim().toLowerCase();
    if (!email || deletedEmails.has(email)) return null;
    const isProtected = email === GLOBAL_SUPERADMIN_EMAIL;
    if (!usersMap.has(email)) {
      usersMap.set(email, {
        id: `crm-${email}`,
        authUserId: null,
        email,
        name: isProtected ? 'Tomasz Bratkowski (Superadmin)' : (fallbackName || email.split('@')[0]),
        role: isProtected ? 'superadmin' : normalizeRbacRole(defaultRole, email),
        mustChangePassword: false,
        isActive: true,
        clubs: isProtected ? ['*'] : [],
        isProtected,
        createdAt: null,
        updatedAt: null,
        lastLoginAt: null,
        source: 'organization_settings',
      });
    } else if (fallbackName) {
      const existing = usersMap.get(email);
      if (!existing.name || existing.name === existing.email.split('@')[0]) {
        existing.name = fallbackName;
      }
    }
    return usersMap.get(email);
  };

  const addClubToApiUser = (userObj, clubId) => {
    if (!userObj || userObj.isProtected) return;
    const norm = normalizeOrgId(clubId);
    if (!norm || norm === 'test' || norm === '*' || !PRODUCTION_CLUB_IDS.includes(norm)) return;
    if (revokedByOrg.get(norm)?.has(userObj.email)) return;
    if (!userObj.clubs.includes(norm)) userObj.clubs.push(norm);
  };

  for (const row of orgSettingsRows || []) {
    const orgId = normalizeOrgId(row.organization_id);
    if (!orgId || orgId === 'test' || !PRODUCTION_CLUB_IDS.includes(orgId)) continue;
    const s = row.settings && typeof row.settings === 'object' ? row.settings : {};
    const revSet = revokedByOrg.get(orgId) || new Set();

    for (const b of Array.isArray(s.board) ? s.board : []) {
      const email = String(b?.memberEmail || b?.email || '').trim().toLowerCase();
      if (!email || deletedEmails.has(email) || b?.isActive === false) continue;
      const bName = b?.memberName || b?.fullName || b?.name || '';
      const u = ensureApiUser(email, bName, 'admin');
      if (u && !b.accessRevoked && !revSet.has(email)) addClubToApiUser(u, orgId);
    }

    for (const sup of Array.isArray(s.supervisors) ? s.supervisors : []) {
      const email = String(sup?.email || sup?.memberEmail || '').trim().toLowerCase();
      if (!email || deletedEmails.has(email) || sup?.isActive === false) continue;
      const supName = sup?.name || sup?.fullName || sup?.memberName || '';
      const u = ensureApiUser(email, supName, 'user');
      if (u && !sup.accessRevoked && !revSet.has(email)) addClubToApiUser(u, orgId);
    }

    for (const au of Array.isArray(s.access_users) ? s.access_users : []) {
      const email = String(au?.email || '').trim().toLowerCase();
      if (!email || deletedEmails.has(email) || au?.active === false) continue;
      const u = ensureApiUser(email, au.name, au.rbacRole || au.role_code || 'user');
      if (u && !revSet.has(email)) addClubToApiUser(u, orgId);
    }
  }

  // 3. Uzupełnij o aktywnych użytkowników z club_memberships
  const { data: memberships } = await client
    .from('club_memberships')
    .select('id, club_id, email, member_name, role, active, updated_at');

  for (const m of memberships || []) {
    const email = String(m.email || '').trim().toLowerCase();
    const clubId = normalizeOrgId(m.club_id);
    if (!email || !clubId || clubId === 'test') continue;
    if (clubId === '*' && email !== GLOBAL_SUPERADMIN_EMAIL) continue;

    if (!usersMap.has(email)) {
      const isProtected = email === GLOBAL_SUPERADMIN_EMAIL;
      usersMap.set(email, {
        id: m.id,
        authUserId: null,
        email,
        name: m.member_name || email.split('@')[0],
        role: isProtected ? 'superadmin' : normalizeRbacRole(m.role, email),
        mustChangePassword: false,
        isActive: isProtected ? true : Boolean(m.active),
        clubs: isProtected ? ['*'] : m.active && PRODUCTION_CLUB_IDS.includes(clubId) ? [clubId] : [],
        isProtected,
        createdAt: null,
        updatedAt: m.updated_at,
        lastLoginAt: null,
        source: 'club_memberships',
      });
    } else {
      const existing = usersMap.get(email);
      if (!existing.isProtected && m.active && PRODUCTION_CLUB_IDS.includes(clubId) && !existing.clubs.includes(clubId)) {
        existing.clubs.push(clubId);
      }
    }
  }

  // Zagwarantuj obecność chronionego konta Superadministratora
  if (!usersMap.has(GLOBAL_SUPERADMIN_EMAIL)) {
    usersMap.set(GLOBAL_SUPERADMIN_EMAIL, {
      id: 'superadmin-root',
      authUserId: null,
      email: GLOBAL_SUPERADMIN_EMAIL,
      name: 'Tomasz Bratkowski (Superadmin)',
      role: 'superadmin',
      mustChangePassword: false,
      isActive: true,
      clubs: ['*'],
      isProtected: true,
      createdAt: null,
      updatedAt: null,
      lastLoginAt: null,
      source: 'system_root',
    });
  }

  const users = Array.from(usersMap.values()).sort((a, b) => {
    if (a.isProtected && !b.isProtected) return -1;
    if (!a.isProtected && b.isProtected) return 1;
    return a.email.localeCompare(b.email, 'pl');
  });

  return { users, dbTablesReady, serviceRoleConfigured: hasServiceRole };
}

export default async function handler(req, res) {
  const cors = applyCors(req, res);

  if (!cors.allowed) {
    return res.status(403).json({
      error: 'Niedozwolone źródło żądania (polityka CORS).',
    });
  }

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { adminClient, anonClient, hasServiceRole } = getSupabaseClients();
  const db = adminClient || anonClient;

  if (!db) {
    return res.status(500).json({ error: 'Brak konfiguracji Supabase po stronie serwera.' });
  }

  const authCheck = await authorizeSuperadmin(req, adminClient || anonClient);
  if (!authCheck.ok) {
    return res.status(authCheck.status).json({ error: authCheck.error });
  }

  try {
    if (req.method === 'GET') {
      const result = await listUsers(db, hasServiceRole);
      return res.status(200).json(result);
    }

    const body = parseBody(req);

    if (req.method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      const name = String(body.name || '').trim() || email.split('@')[0];
      const requestedRole = String(body.role || '').trim().toLowerCase();
      const role = normalizeRbacRole(body.role, email);
      const clubs = sanitizeClubs(body.clubs, email);

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Podaj prawidłowy adres e-mail użytkownika.' });
      }
      if (email === GLOBAL_SUPERADMIN_EMAIL) {
        return res.status(400).json({ error: 'Konto Superadministratora już istnieje i jest chronione.' });
      }
      if (requestedRole === 'superadmin' || requestedRole === 'super_admin' || !VALID_ROLES.includes(role) || role === 'superadmin') {
        return res.status(400).json({ error: 'Nieprawidłowa rola. Rola Super Admin jest zastrzeżona — wybierz Admin lub User.' });
      }
      if (clubs.length === 0) {
        return res.status(400).json({ error: 'Przypisz użytkownikowi co najmniej jedno koło naukowe.' });
      }

      const starterPassword = resolveStarterPassword();
      const starterHash = await hashPassword(starterPassword, email);
      let authUserId = null;

      if (adminClient) {
        const { data: createdAuth, error: authError } = await adminClient.auth.admin.createUser({
          email,
          password: starterPassword,
          email_confirm: true,
          app_metadata: { role, clubs },
          user_metadata: { name, must_change_password: true },
        });
        if (!authError && createdAuth?.user?.id) {
          authUserId = createdAuth.user.id;
        } else if (authError && /already|exists|registered/i.test(authError.message || '')) {
          const { data: listData } = await adminClient.auth.admin.listUsers({ perPage: 1000 });
          const matched = (listData?.users || []).find(
            (u) => String(u.email || '').toLowerCase() === email
          );
          if (matched?.id) {
            authUserId = matched.id;
            await adminClient.auth.admin.updateUserById(authUserId, {
              password: starterPassword,
              ban_duration: 'none',
              app_metadata: { role, clubs },
              user_metadata: { name, must_change_password: true },
            });
          }
        }
      }

      const { data: profile, error: upsertErr } = await db
        .from('user_profiles')
        .upsert(
          {
            ...(authUserId ? { auth_user_id: authUserId } : {}),
            email,
            name,
            role,
            password_hash: starterHash,
            must_change_password: true,
            is_active: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'email' }
        )
        .select('id, email, name, role, must_change_password, is_active')
        .single();

      if (upsertErr && upsertErr.code !== 'PGRST205') {
        return res.status(500).json({
          error: `Błąd zapisu profilu w bazie: ${upsertErr.message}`,
          requiresServiceRole: !hasServiceRole,
        });
      }

      if (profile?.id) {
        await db.from('user_organization_access').delete().eq('user_id', profile.id);
        await db.from('user_organization_access').insert(
          clubs.map((orgId) => ({
            user_id: profile.id,
            organization_id: orgId,
            role,
          }))
        );
      }

      await syncMembershipAndSettings(db, hasServiceRole, {
        email,
        name,
        role,
        clubs,
        isActive: true,
        resetStarterPassword: true,
        starterHash,
      });

      const listResult = await listUsers(db, hasServiceRole);
      return res.status(201).json({
        success: true,
        starterPassword,
        user: listResult.users.find((u) => u.email === email) || {
          email,
          name,
          role,
          clubs,
          mustChangePassword: true,
          isActive: true,
        },
        users: listResult.users,
      });
    }

    if (req.method === 'PUT') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email) {
        return res.status(400).json({ error: 'Brak adresu e-mail użytkownika.' });
      }
      if (email === GLOBAL_SUPERADMIN_EMAIL) {
        return res.status(403).json({
          error: 'Konto Superadministratora (atomekb73@gmail.com) jest chronione przed edycją roli, blokadą i resetem.',
        });
      }

      const action = String(body.action || 'update').trim().toLowerCase();

      const { data: existingProfile } = await db
        .from('user_profiles')
        .select('id, auth_user_id, email, name, role, is_active')
        .ilike('email', email)
        .maybeSingle();

      if (action === 'reset_password') {
        const starterPassword = resolveStarterPassword();
        const starterHash = await hashPassword(starterPassword, email);
        let resolvedAuthUserId = existingProfile?.auth_user_id || null;

        if (adminClient) {
          if (!resolvedAuthUserId) {
            const { data: listData } = await adminClient.auth.admin.listUsers({ perPage: 1000 });
            const matched = (listData?.users || []).find(
              (u) => String(u.email || '').toLowerCase() === email
            );
            if (matched?.id) {
              resolvedAuthUserId = matched.id;
            }
          }

          if (resolvedAuthUserId) {
            await adminClient.auth.admin.updateUserById(resolvedAuthUserId, {
              password: starterPassword,
              app_metadata: {
                role: existingProfile?.role || 'user',
              },
              user_metadata: {
                name: existingProfile?.name || email.split('@')[0],
                must_change_password: true,
              },
            });
          } else {
            const { data: createdAuth } = await adminClient.auth.admin.createUser({
              email,
              password: starterPassword,
              email_confirm: true,
              app_metadata: { role: existingProfile?.role || 'user' },
              user_metadata: {
                name: existingProfile?.name || email.split('@')[0],
                must_change_password: true,
              },
            });
            if (createdAuth?.user?.id) {
              resolvedAuthUserId = createdAuth.user.id;
            }
          }
        }

        if (existingProfile?.id) {
          await db
            .from('user_profiles')
            .update({
              ...(resolvedAuthUserId ? { auth_user_id: resolvedAuthUserId } : {}),
              password_hash: starterHash,
              must_change_password: true,
              updated_at: new Date().toISOString(),
            })
            .eq('id', existingProfile.id);
        }

        // Wyzeruj hasło i przywróć wymuszenie zmiany w organization_settings (kolumna JSONB settings)
        for (const clubId of ACTIVE_CRM_ORGS) {
          const { data: rows } = await db
            .from('organization_settings')
            .select('id, organization_id, settings')
            .eq('organization_id', clubId)
            .limit(1);

          const row = rows?.[0] || null;
          if (!row?.id) continue;
          const currentSettings = row.settings && typeof row.settings === 'object' ? { ...row.settings } : {};
          currentSettings.user_first_login_status = {
            ...(currentSettings.user_first_login_status || {}),
            [email]: true,
          };
          const pwdMap =
            currentSettings.user_passwords && typeof currentSettings.user_passwords === 'object'
              ? { ...currentSettings.user_passwords }
              : {};
          pwdMap[email] = starterHash;
          currentSettings.user_passwords = pwdMap;
          if (
            clubId === 'skn_seksuologii' &&
            currentSettings.rbac_users_registry &&
            currentSettings.rbac_users_registry[email]
          ) {
            currentSettings.rbac_users_registry = {
              ...currentSettings.rbac_users_registry,
              [email]: {
                ...currentSettings.rbac_users_registry[email],
                passwordHash: starterHash,
                mustChangePassword: true,
                updatedAt: new Date().toISOString(),
              },
            };
          }
          await db
            .from('organization_settings')
            .update({ settings: currentSettings, updated_at: new Date().toISOString() })
            .eq('id', row.id);
        }

        const listResult = await listUsers(db, hasServiceRole);
        return res.status(200).json({
          success: true,
          starterPassword,
          message: `Wygenerowano nowe tymczasowe hasło startowe dla ${email}.`,
          users: listResult.users,
        });
      }

      if (action === 'toggle_active') {
        const nextActive = Boolean(body.isActive);
        if (adminClient && existingProfile?.auth_user_id) {
          await adminClient.auth.admin.updateUserById(existingProfile.auth_user_id, {
            ban_duration: nextActive ? 'none' : '876000h',
          });
        }
        if (existingProfile?.id) {
          await db
            .from('user_profiles')
            .update({ is_active: nextActive, updated_at: new Date().toISOString() })
            .eq('id', existingProfile.id);
        }
        if (hasServiceRole) {
          await db
            .from('club_memberships')
            .update({ active: nextActive, updated_at: new Date().toISOString() })
            .ilike('email', email);
        }

        const listResult = await listUsers(db, hasServiceRole);
        return res.status(200).json({ success: true, users: listResult.users });
      }

      // Standardowa edycja: name, role, clubs
      const name = String(body.name || existingProfile?.name || email.split('@')[0]).trim();
      const requestedRole = String(body.role || '').trim().toLowerCase();
      const role = normalizeRbacRole(body.role || existingProfile?.role, email);
      const clubs = sanitizeClubs(body.clubs, email);

      if (requestedRole === 'superadmin' || requestedRole === 'super_admin' || role === 'superadmin') {
        return res.status(400).json({ error: 'Rola Super Admin jest zastrzeżona.' });
      }
      if (clubs.length === 0) {
        return res.status(400).json({ error: 'Użytkownik musi być przypisany do co najmniej jednego koła.' });
      }

      const isActive = body.isActive !== undefined ? Boolean(body.isActive) : existingProfile?.is_active !== false;

      if (existingProfile?.id) {
        await db
          .from('user_profiles')
          .update({ name, role, is_active: isActive, updated_at: new Date().toISOString() })
          .eq('id', existingProfile.id);

        await db.from('user_organization_access').delete().eq('user_id', existingProfile.id);
        await db.from('user_organization_access').insert(
          clubs.map((orgId) => ({
            user_id: existingProfile.id,
            organization_id: orgId,
            role,
          }))
        );
      } else {
        const { data: created } = await db
          .from('user_profiles')
          .upsert(
            {
              email,
              name,
              role,
              must_change_password: false,
              is_active: isActive,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'email' }
          )
          .select('id')
          .maybeSingle();

        if (created?.id) {
          await db.from('user_organization_access').delete().eq('user_id', created.id);
          await db.from('user_organization_access').insert(
            clubs.map((orgId) => ({
              user_id: created.id,
              organization_id: orgId,
              role,
            }))
          );
        }
      }

      await syncMembershipAndSettings(db, hasServiceRole, {
        email,
        name,
        role,
        clubs,
        isActive,
        resetStarterPassword: false,
      });

      const listResult = await listUsers(db, hasServiceRole);
      return res.status(200).json({ success: true, users: listResult.users });
    }

    if (req.method === 'DELETE') {
      const email = String(body.email || req.query?.email || '').trim().toLowerCase();
      if (!email) {
        return res.status(400).json({ error: 'Brak adresu e-mail użytkownika do usunięcia.' });
      }
      if (email === GLOBAL_SUPERADMIN_EMAIL) {
        return res.status(403).json({
          error: 'Konto Superadministratora (atomekb73@gmail.com) jest chronione i nie może zostać usunięte.',
        });
      }

      const { data: existingProfile } = await db
        .from('user_profiles')
        .select('id, auth_user_id')
        .ilike('email', email)
        .maybeSingle();

      if (adminClient && existingProfile?.auth_user_id) {
        await adminClient.auth.admin.deleteUser(existingProfile.auth_user_id);
      }
      if (existingProfile?.id) {
        await db.from('user_organization_access').delete().eq('user_id', existingProfile.id);
        await db.from('user_profiles').delete().eq('id', existingProfile.id);
      }

      await syncMembershipAndSettings(db, hasServiceRole, {
        email,
        name: '',
        role: 'user',
        clubs: [],
        isActive: false,
        resetStarterPassword: false,
        isDeleted: true,
      });

      const listResult = await listUsers(db, hasServiceRole);
      return res.status(200).json({ success: true, users: listResult.users });
    }

    return res.status(405).json({ error: `Metoda ${req.method} nie jest obsługiwana.` });
  } catch (err) {
    console.error('[api/admin/users] Error:', err);
    return res.status(500).json({
      error: err?.message || 'Wewnętrzny błąd serwera podczas zarządzania kontami.',
    });
  }
}
