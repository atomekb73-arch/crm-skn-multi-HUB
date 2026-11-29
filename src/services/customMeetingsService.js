import { getSupabaseForOrg, fetchAllTenantRows } from '../supabaseClient';
import { getCustomMeetings, setOrgStorage } from '../utils/storage';

let _meetingsTableMissing = false;

function isTableNotFoundError(err) {
  if (!err) return false;
  const msg = String(err.message || err.details || err.hint || '').toLowerCase();
  const code = String(err.code || '').toUpperCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    err.status === 404 ||
    msg.includes('could not find the table') ||
    (msg.includes('meetings') && msg.includes('schema cache')) ||
    msg.includes('does not exist')
  );
}

/**
 * Normalizuje rekord z Supabase (tabela meetings lub meeting_metadata)
 * do pełnego obiektu spotkania używanego w aplikacji.
 */
function normalizeMeetingFromRow(row, orgId) {
  if (!row) return null;
  const custom = (row.custom_payload && typeof row.custom_payload === 'object') ? row.custom_payload : {};
  const meetingId = row.meeting_key || row.id;

  return {
    ...custom,
    id: meetingId,
    code: row.code || custom.code || (meetingId && String(meetingId).startsWith('custom_') ? `M-${String(meetingId).replace(/\D/g, '').slice(-4) || '01'}` : meetingId),
    title: row.title || custom.title || 'Spotkanie koła',
    date: row.meeting_date || custom.date || custom.startDate || new Date().toISOString().slice(0, 10),
    startDate: row.start_date || custom.startDate || row.meeting_date || custom.date,
    endDate: row.end_date || custom.endDate || '',
    daysCount: Number(row.days_count || custom.daysCount || 1),
    time: row.time || custom.time || '18:00 - 19:30',
    formattedDate: row.formatted_date || custom.formattedDate || '',
    speaker: row.speaker || custom.speaker || 'Prelegent / Zarząd Koła',
    who: row.speaker || custom.who || custom.speaker || 'Prelegent / Zarząd Koła',
    eventMode: row.event_mode || custom.eventMode || 'stacjonarnie',
    mode: row.event_mode || custom.mode || custom.eventMode || 'stacjonarnie',
    forma: row.forma || custom.forma || (row.event_mode === 'online' ? 'Online' : row.event_mode === 'hybrydowo' ? 'Hybrydowo' : 'Stacjonarnie'),
    academicYear: row.academic_year || custom.academicYear || '',
    academicYearShort: row.academic_year_short || custom.academicYearShort || '',
    type: row.meeting_type || custom.type || custom.meetingType || 'mandatory',
    meetingType: row.meeting_type || custom.meetingType || custom.type || 'mandatory',
    isCustom: true,
    isUpcoming: new Date(row.end_date || row.meeting_date || custom.endDate || custom.date || Date.now()) >= new Date(),
    totalParticipants: Number(row.total_participants ?? custom.totalParticipants ?? 0),
    coOrganizers: Array.isArray(row.co_organizers) ? row.co_organizers : (Array.isArray(custom.coOrganizers) ? custom.coOrganizers : []),
    attendees: Array.isArray(custom.attendees) ? custom.attendees : [],
    participantRecords: Array.isArray(custom.participantRecords) ? custom.participantRecords : [],
    organization_id: row.organization_id || orgId,
    createdAt: row.created_at || custom.createdAt,
    updatedAt: row.updated_at || custom.updatedAt,
  };
}

/**
 * Pobiera spotkania dodane ręcznie bezpośrednio z bazy Supabase (Single Source of Truth).
 * W razie braku sieci aktualizuje i zwraca kopię z pamięci podręcznej.
 */
export async function fetchCustomMeetingsFromSupabase(orgId = 'skn_seksuologii') {
  const cleanOrg = String(orgId || 'skn_seksuologii').trim().toLowerCase();
  const tenantClient = getSupabaseForOrg(cleanOrg);

  // 1. Próba pobrania z dedykowanej tabeli `meetings`
  if (!_meetingsTableMissing) {
    try {
      const { data, error } = await tenantClient
        .from('meetings')
        .select('*')
        .eq('organization_id', cleanOrg)
        .order('meeting_date', { ascending: false });

      if (!error && Array.isArray(data)) {
        const normalized = data.map(r => normalizeMeetingFromRow(r, cleanOrg)).filter(Boolean);
        setOrgStorage(cleanOrg, 'custom_meetings', normalized);
        return normalized;
      }

      if (isTableNotFoundError(error)) {
        _meetingsTableMissing = true;
      } else if (error) {
        console.warn('[fetchCustomMeetingsFromSupabase] Błąd z tabeli meetings:', error);
      }
    } catch (err) {
      if (isTableNotFoundError(err)) {
        _meetingsTableMissing = true;
      } else {
        console.warn('[fetchCustomMeetingsFromSupabase] Wyjątek pobierania meetings:', err);
      }
    }
  }

  // 2. Pobranie z tabeli `meeting_metadata` (zawierającej custom_payload)
  try {
    const { data: metaRows, error: metaErr } = await tenantClient
      .from('meeting_metadata')
      .select('*')
      .eq('organization_id', cleanOrg)
      .order('meeting_date', { ascending: false });

    if (!metaErr && Array.isArray(metaRows)) {
      const customOnly = metaRows
        .filter(r => {
          const payload = r.custom_payload;
          return (
            (payload && typeof payload === 'object' && payload.isCustom) ||
            String(r.meeting_key || '').startsWith('custom_') ||
            String(r.id || '').includes('_custom_')
          );
        })
        .map(r => normalizeMeetingFromRow(r, cleanOrg))
        .filter(Boolean);

      setOrgStorage(cleanOrg, 'custom_meetings', customOnly);
      return customOnly;
    }

    if (metaErr) {
      console.warn('[fetchCustomMeetingsFromSupabase] Błąd pobierania meeting_metadata:', metaErr);
    }
  } catch (err) {
    console.warn('[fetchCustomMeetingsFromSupabase] Wyjątek meeting_metadata:', err);
  }

  // Fallback offline do localStorage
  return getCustomMeetings(cleanOrg);
}

/**
 * Zapisuje lub aktualizuje spotkanie ręczne bezpośrednio w Supabase jako SSOT.
 * ZERO CICHYCH BŁĘDÓW: w razie błędu RLS, braku sesji lub błędu sieci wyrzuca wyjątek,
 * uniemożliwiając ciche zapisanie w wyłącznie lokalnym stanie.
 */
export async function saveCustomMeetingToSupabase(meeting, orgId = 'skn_seksuologii') {
  if (!meeting || !meeting.title) {
    throw new Error('Brak tytułu lub nieprawidłowy obiekt spotkania.');
  }

  const cleanOrg = String(orgId || meeting.organization_id || 'skn_seksuologii').trim().toLowerCase();
  const tenantClient = getSupabaseForOrg(cleanOrg);
  const meetingId = String(meeting.id || `custom_${Date.now()}`).trim();
  const cleanCode = String(meeting.code || 'M01').replace(/[\[\]]/g, '').trim().toUpperCase();
  const startDateVal = meeting.startDate || meeting.date || new Date().toISOString().slice(0, 10);
  const totalParticipantsNum = Number(meeting.totalParticipants) > 0 ? Number(meeting.totalParticipants) : 0;
  const coOrganizersList = Array.isArray(meeting.coOrganizers) ? meeting.coOrganizers : [];

  // Sprawdzenie sesji uwierzytelniania w Supabase
  try {
    const { data: sessionData, error: sessionErr } = await tenantClient.auth.getSession();
    if (sessionErr) {
      console.warn('[saveCustomMeetingToSupabase] Uwaga: błąd sesji Supabase:', sessionErr);
    }
  } catch (e) {
    console.warn('[saveCustomMeetingToSupabase] getSession exception:', e);
  }

  const customMeetingObject = {
    ...meeting,
    id: meetingId,
    code: cleanCode,
    title: meeting.title.trim(),
    date: startDateVal,
    startDate: startDateVal,
    endDate: meeting.endDate || '',
    daysCount: Number(meeting.daysCount || 1),
    time: meeting.time || '18:00 - 19:30',
    formattedDate: meeting.formattedDate || '',
    speaker: meeting.speaker?.trim() || 'Prelegent / Zarząd Koła',
    who: meeting.who?.trim() || meeting.speaker?.trim() || 'Prelegent / Zarząd Koła',
    eventMode: meeting.eventMode || 'stacjonarnie',
    mode: meeting.mode || meeting.eventMode || 'stacjonarnie',
    forma: meeting.forma || (meeting.eventMode === 'online' ? 'Online' : meeting.eventMode === 'hybrydowo' ? 'Hybrydowo' : 'Stacjonarnie'),
    academicYear: meeting.academicYear || '',
    academicYearShort: meeting.academicYearShort || '',
    type: meeting.defaultType || meeting.type || meeting.meetingType || 'mandatory',
    meetingType: meeting.defaultType || meeting.type || meeting.meetingType || 'mandatory',
    isCustom: true,
    totalParticipants: totalParticipantsNum,
    coOrganizers: coOrganizersList,
    organization_id: cleanOrg,
    updatedAt: new Date().toISOString(),
  };

  // 1. Zapis do dedykowanej tabeli `meetings` w Supabase (jeśli tabela istnieje w schemacie)
  if (!_meetingsTableMissing) {
    const meetingsPayload = {
      id: meetingId,
      organization_id: cleanOrg,
      code: cleanCode,
      title: customMeetingObject.title,
      meeting_date: startDateVal,
      start_date: startDateVal,
      end_date: customMeetingObject.endDate || null,
      time: customMeetingObject.time,
      formatted_date: customMeetingObject.formattedDate,
      speaker: customMeetingObject.speaker,
      event_mode: customMeetingObject.eventMode,
      forma: customMeetingObject.forma,
      days_count: customMeetingObject.daysCount,
      meeting_type: customMeetingObject.type,
      academic_year: customMeetingObject.academicYear,
      academic_year_short: customMeetingObject.academicYearShort,
      is_custom: true,
      total_participants: totalParticipantsNum,
      co_organizers: coOrganizersList,
      custom_payload: customMeetingObject,
      updated_at: new Date().toISOString(),
    };

    try {
      const { data, error } = await tenantClient
        .from('meetings')
        .upsert(meetingsPayload, { onConflict: 'organization_id,code' })
        .select()
        .single();

      if (!error && data) {
        const normalized = normalizeMeetingFromRow(data, cleanOrg);
        updateLocalCustomMeetingsCache(cleanOrg, normalized);
        return normalized;
      }

      if (isTableNotFoundError(error)) {
        _meetingsTableMissing = true;
      } else if (error) {
        // Krytyczny błąd bazy Supabase (np. RLS 42501, naruszenie klucza itp.)
        console.error('[saveCustomMeetingToSupabase] Błąd zapisu do tabeli meetings:', error);
        throw error;
      }
    } catch (err) {
      if (isTableNotFoundError(err)) {
        _meetingsTableMissing = true;
      } else {
        throw err;
      }
    }
  }

  // 2. Bezpieczny, aktywny SSOT w tabeli `meeting_metadata` (istniejącej i zweryfikowanej)
  const metaPayload = {
    id: `${cleanOrg}_${meetingId}`,
    organization_id: cleanOrg,
    meeting_key: meetingId,
    title: customMeetingObject.title,
    meeting_date: startDateVal,
    meeting_type: customMeetingObject.type,
    total_participants: totalParticipantsNum,
    co_organizers: coOrganizersList,
    custom_payload: customMeetingObject,
    updated_at: new Date().toISOString(),
  };

  const { data: metaData, error: metaErr } = await tenantClient
    .from('meeting_metadata')
    .upsert(metaPayload, { onConflict: 'organization_id,meeting_key' })
    .select()
    .single();

  if (metaErr) {
    console.error('[saveCustomMeetingToSupabase] Krytyczny błąd zapisu w meeting_metadata:', metaErr);
    throw metaErr;
  }

  const normalized = normalizeMeetingFromRow(metaData || metaPayload, cleanOrg);
  updateLocalCustomMeetingsCache(cleanOrg, normalized);
  return normalized;
}

/**
 * Usuwa spotkanie z bazy Supabase (oraz z lokalnej pamięci podręcznej).
 */
export async function deleteCustomMeetingFromSupabase(meetingId, orgId = 'skn_seksuologii') {
  if (!meetingId) return;
  const cleanOrg = String(orgId || 'skn_seksuologii').trim().toLowerCase();
  const tenantClient = getSupabaseForOrg(cleanOrg);

  // Usuń z tabeli meetings (jeśli istnieje)
  if (!_meetingsTableMissing) {
    try {
      const { error } = await tenantClient
        .from('meetings')
        .delete()
        .eq('organization_id', cleanOrg)
        .or(`id.eq.${meetingId},code.eq.${meetingId}`);
      if (error && !isTableNotFoundError(error)) {
        console.warn('[deleteCustomMeetingFromSupabase] meetings delete warning:', error);
      }
    } catch (e) {
      // ignore
    }
  }

  // Usuń z meeting_metadata
  try {
    const { error: metaErr } = await tenantClient
      .from('meeting_metadata')
      .delete()
      .eq('organization_id', cleanOrg)
      .or(`meeting_key.eq.${meetingId},id.eq.${cleanOrg}_${meetingId}`);

    if (metaErr) {
      console.warn('[deleteCustomMeetingFromSupabase] meeting_metadata delete warning:', metaErr);
      throw metaErr;
    }
  } catch (err) {
    console.error('[deleteCustomMeetingFromSupabase] Error deleting from Supabase:', err);
    throw err;
  }

  // Usuń z lokalnego cache
  const current = getCustomMeetings(cleanOrg);
  const updated = current.filter(m => m.id !== meetingId && m.code !== meetingId);
  setOrgStorage(cleanOrg, 'custom_meetings', updated);
}

function updateLocalCustomMeetingsCache(orgId, meeting) {
  const current = getCustomMeetings(orgId);
  const mId = meeting.id || meeting.code;
  const existingIdx = current.findIndex(m => m.id === mId || (m.code && m.code === meeting.code));
  let updated;
  if (existingIdx >= 0) {
    updated = [...current];
    updated[existingIdx] = { ...updated[existingIdx], ...meeting };
  } else {
    updated = [...current, meeting];
  }
  setOrgStorage(orgId, 'custom_meetings', updated);
}
