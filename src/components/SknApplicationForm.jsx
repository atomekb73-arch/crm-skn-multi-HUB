import React, { useState, useMemo, useEffect } from 'react';
import { supabase, getSupabaseForOrg } from '../supabaseClient';
import { useOrg, DEFAULT_ORGS } from '../context/OrgContext';
import { getWskzOrgById } from '../config/wskzRegistry';
import { getTenantTheme } from '../theme/tenantTheme';
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  GraduationCap,
  Lock,
  MessageSquare,
  VideoOff,
  FileCheck,
  Sparkles,
  Check,
  RotateCcw,
  X,
  ArrowRight,
  Phone,
} from 'lucide-react';

// Wyrażenie regularne dla numeru indeksu: dokładnie 4 lub 5 cyfr, bez wiodącego zera
const INDEX_REGEX = /^[1-9][0-9]{3,4}$/;

// Standardowy wzorzec poprawnej struktury adresu e-mail
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

// Oficjalne kierunki studiów w Wydziale Psychologii WSKZ
const RECRUITMENT_STUDY_FIELDS = [
  'Psychologia',
  'Psychologia w biznesie',
];

// Preferowane kanały komunikacji (spotkania online + bieżący kontakt organizacyjny)
const CONTACT_CHANNELS_OPTIONS = [
  {
    id: 'E-mail',
    label: 'E-mail',
    desc: 'Korespondencja organizacyjna, komunikaty i materiały',
  },
  {
    id: 'WhatsApp',
    label: 'WhatsApp',
    desc: 'Bieżący kontakt i grupa komunikacyjna Koła',
  },
  {
    id: 'Komunikatory wideo (Teams / Zoom / Google Meet)',
    label: 'Komunikatory wideo (Teams / Zoom / Google Meet)',
    desc: 'Spotkania online, seminaria naukowe i warsztaty Koła',
  },
];

// Słownik najczęstszych literówek w domenach pocztowych
const DOMAIN_TYPOS = {
  'gail.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.pl': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmaii.com': 'gmail.com',
  'interi.pl': 'interia.pl',
  'interia.con': 'interia.pl',
  'itneria.pl': 'interia.pl',
  'wp.con': 'wp.pl',
  'wpp.pl': 'wp.pl',
  'wp.pll': 'wp.pl',
  'onet.con': 'onet.pl',
  'onett.pl': 'onet.pl',
  'o2.con': 'o2.pl',
  'op.con': 'op.pl',
  'wskz.con': 'wskz.pl',
  'wskz.pll': 'wskz.pl',
  'student.wskz.con': 'student.wskz.pl',
  'yahoo.con': 'yahoo.com',
  'hotmail.con': 'hotmail.com',
  'outlook.con': 'outlook.com',
};

// Reguły formatowania i walidacji numerów telefonów (Polska, Europa, USA, Kanada i międzynarodowe)
const PHONE_COUNTRY_RULES = [
  // Ameryka Północna (NANP - USA, Kanada): kod +1, 10 cyfr
  { dial: '+1', name: 'USA / Kanada', prefixDigits: '1', nationalDigits: 10, format: d => `+1 (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` },
  // Polska: kod +48, 9 cyfr
  { dial: '+48', name: 'Polska', prefixDigits: '48', nationalDigits: 9, format: d => `+48 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` },
  // Wielka Brytania: kod +44, 9-10 cyfr
  { dial: '+44', name: 'Wielka Brytania', prefixDigits: '44', minNational: 9, maxNational: 10, format: d => `+44 ${d.slice(0, 4)} ${d.slice(4)}` },
  // Niemcy: kod +49, 8-11 cyfr
  { dial: '+49', name: 'Niemcy', prefixDigits: '49', minNational: 8, maxNational: 11, format: d => `+49 ${d.slice(0, 3)} ${d.slice(3)}` },
  // Ukraina: kod +380, 9 cyfr
  { dial: '+380', name: 'Ukraina', prefixDigits: '380', nationalDigits: 9, format: d => `+380 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}` },
  // Czechy: kod +420, 9 cyfr
  { dial: '+420', name: 'Czechy', prefixDigits: '420', nationalDigits: 9, format: d => `+420 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` },
  // Słowacja: kod +421, 9 cyfr
  { dial: '+421', name: 'Słowacja', prefixDigits: '421', nationalDigits: 9, format: d => `+421 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` },
  // Francja: kod +33, 9 cyfr
  { dial: '+33', name: 'Francja', prefixDigits: '33', nationalDigits: 9, format: d => `+33 ${d.slice(0, 1)} ${d.slice(1, 3)} ${d.slice(3, 5)} ${d.slice(5, 7)} ${d.slice(7)}` },
  // Włochy: kod +39, 9-11 cyfr
  { dial: '+39', name: 'Włochy', prefixDigits: '39', minNational: 9, maxNational: 11, format: d => `+39 ${d.slice(0, 3)} ${d.slice(3)}` },
  // Hiszpania: kod +34, 9 cyfr
  { dial: '+34', name: 'Hiszpania', prefixDigits: '34', nationalDigits: 9, format: d => `+34 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` },
  // Holandia: kod +31, 9 cyfr
  { dial: '+31', name: 'Holandia', prefixDigits: '31', nationalDigits: 9, format: d => `+31 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}` },
  // Belgia: kod +32, 8-9 cyfr
  { dial: '+32', name: 'Belgia', prefixDigits: '32', minNational: 8, maxNational: 9, format: d => `+32 ${d.slice(0, 3)} ${d.slice(3)}` },
  // Austria: kod +43, 7-13 cyfr
  { dial: '+43', name: 'Austria', prefixDigits: '43', minNational: 7, maxNational: 13, format: d => `+43 ${d.slice(0, 3)} ${d.slice(3)}` },
  // Szwajcaria: kod +41, 9 cyfr
  { dial: '+41', name: 'Szwajcaria', prefixDigits: '41', nationalDigits: 9, format: d => `+41 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}` },
  // Szwecja: kod +46, 7-10 cyfr
  { dial: '+46', name: 'Szwecja', prefixDigits: '46', minNational: 7, maxNational: 10, format: d => `+46 ${d.slice(0, 3)} ${d.slice(3)}` },
  // Norwegia: kod +47, 8 cyfr
  { dial: '+47', name: 'Norwegia', prefixDigits: '47', nationalDigits: 8, format: d => `+47 ${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5)}` },
  // Dania: kod +45, 8 cyfr
  { dial: '+45', name: 'Dania', prefixDigits: '45', nationalDigits: 8, format: d => `+45 ${d.slice(0, 2)} ${d.slice(2, 4)} ${d.slice(4, 6)} ${d.slice(6)}` },
  // Irlandia: kod +353, 9 cyfr
  { dial: '+353', name: 'Irlandia', prefixDigits: '353', nationalDigits: 9, format: d => `+353 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}` },
  // Portugalia: kod +351, 9 cyfr
  { dial: '+351', name: 'Portugalia', prefixDigits: '351', nationalDigits: 9, format: d => `+351 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` },
  // Grecja: kod +30, 10 cyfr
  { dial: '+30', name: 'Grecja', prefixDigits: '30', nationalDigits: 10, format: d => `+30 ${d.slice(0, 4)} ${d.slice(4)}` },
  // Litwa: kod +370, 8 cyfr
  { dial: '+370', name: 'Litwa', prefixDigits: '370', nationalDigits: 8, format: d => `+370 ${d.slice(0, 3)} ${d.slice(3)}` },
  // Łotwa: kod +371, 8 cyfr
  { dial: '+371', name: 'Łotwa', prefixDigits: '371', nationalDigits: 8, format: d => `+371 ${d.slice(0, 4)} ${d.slice(4)}` },
  // Estonia: kod +372, 7-8 cyfr
  { dial: '+372', name: 'Estonia', prefixDigits: '372', minNational: 7, maxNational: 8, format: d => `+372 ${d.slice(0, 4)} ${d.slice(4)}` },
  // Finlandia: kod +358, 7-10 cyfr
  { dial: '+358', name: 'Finlandia', prefixDigits: '358', minNational: 7, maxNational: 10, format: d => `+358 ${d.slice(0, 3)} ${d.slice(3)}` },
];

// Kanoniczne identyfikatory aktywnych kół naukowych w bazie Supabase
const VALID_ACTIVE_ORG_IDS = ['skn_seksuologii', 'uzaleznienia', 'psychoonkologia', 'skn_dzieci_i_mlodziezy'];

/**
 * Mapuje parametr URL / stary slug / alias na kanoniczne organization_id w Supabase.
 * Zwraca null, jeśli parametr jest nieznany, uszkodzony lub archiwalny/testowy.
 */
function resolveCanonicalOrgId(rawParam) {
  if (!rawParam || typeof rawParam !== 'string') return null;
  const clean = rawParam
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  if (!clean || clean === 'test' || clean === 'null' || clean === 'undefined') {
    return null;
  }

  // SKN Psychologii Dzieci i Młodzieży (SKN PDiM)
  if (
    clean === 'skn_dzieci_i_mlodziezy' ||
    clean === 'skn-dzieci-i-mlodziezy' ||
    clean === 'skn-psychologii-dzieci-i-mlodziezy' ||
    clean === 'skn_psychologii_dzieci_i_mlodziezy' ||
    clean === 'dzieci_i_mlodziezy' ||
    clean === 'skn_pdim' ||
    clean === 'skn-pdim' ||
    clean === 'pdim' ||
    clean.includes('dzieci')
  ) {
    return 'skn_dzieci_i_mlodziezy';
  }

  // SKN Psychoonkologii
  if (
    clean === 'psychoonkologia' ||
    clean === 'psychoonkologii' ||
    clean === 'skn_psychoonkologii' ||
    clean === 'skn-psychoonkologii' ||
    clean === 'skn-psychoonkologia' ||
    clean === 'sknp' ||
    clean === 'onko' ||
    clean.includes('psychoonko')
  ) {
    return 'psychoonkologia';
  }

  // SKN Zachowań Ryzykownych i Uzależnień
  if (
    clean === 'uzaleznienia' ||
    clean === 'uzaleznien' ||
    clean === 'sknu' ||
    clean === 'uzal' ||
    clean === 'skn_uzaleznien' ||
    clean === 'skn_uzaleznienia' ||
    clean === 'skn-uzaleznien' ||
    clean === 'skn-uzaleznienia' ||
    clean.includes('uzalez') ||
    clean.includes('ryzykown') ||
    clean.includes('zachowan')
  ) {
    return 'uzaleznienia';
  }

  // SKN Seksuologii
  if (
    clean === 'skn_seksuologii' ||
    clean === 'skn-seksuologii' ||
    clean === 'skn-seksuologia' ||
    clean === 'seksuologia' ||
    clean === 'seksuologii' ||
    clean === 'skns' ||
    clean === 'seks' ||
    clean === 'skn-template' ||
    clean.includes('seksuolog')
  ) {
    return 'skn_seksuologii';
  }

  return null;
}

export default function SknApplicationForm({ orgId: propOrgId = null }) {
  const orgCtx = typeof useOrg === 'function' ? useOrg() : null;
  const [manualFallbackMode, setManualFallbackMode] = useState(false);

  // Rozpoznawanie organizacji, walidacja parametru URL oraz obsługa starych/nieaktualnych linków
  const { initialOrgId, isOrgLocked, isInvalidLink, rawInvalidParam, wasLegacyAlias } = useMemo(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlOrg =
        params.get('org') ||
        params.get('club') ||
        params.get('club_id') ||
        params.get('organization_id') ||
        params.get('kolo') ||
        params.get('tenant') ||
        params.get('slug');

      if (urlOrg !== null && urlOrg !== undefined) {
        const canonical = resolveCanonicalOrgId(urlOrg);
        if (canonical) {
          return {
            initialOrgId: canonical,
            isOrgLocked: true,
            isInvalidLink: false,
            rawInvalidParam: null,
            wasLegacyAlias: urlOrg.trim().toLowerCase() !== canonical || !params.get('org'),
          };
        }
        return {
          initialOrgId: null,
          isOrgLocked: true,
          isInvalidLink: true,
          rawInvalidParam: urlOrg,
          wasLegacyAlias: false,
        };
      }

      if (window.location.hash) {
        const hashStr = window.location.hash.replace(/^#/, '');
        const hashMatch = hashStr.match(/(?:^|[?&/])(org|club|club_id|organization_id|kolo|tenant|slug)=([^&]+)/i);
        if (hashMatch && hashMatch[2]) {
          const decodedHashVal = decodeURIComponent(hashMatch[2]);
          const canonical = resolveCanonicalOrgId(decodedHashVal);
          if (canonical) {
            return {
              initialOrgId: canonical,
              isOrgLocked: true,
              isInvalidLink: false,
              rawInvalidParam: null,
              wasLegacyAlias: true,
            };
          }
          return {
            initialOrgId: null,
            isOrgLocked: true,
            isInvalidLink: true,
            rawInvalidParam: decodedHashVal,
            wasLegacyAlias: false,
          };
        }
      }
    }

    if (propOrgId) {
      const canonical = resolveCanonicalOrgId(String(propOrgId));
      if (canonical) {
        return {
          initialOrgId: canonical,
          isOrgLocked: true,
          isInvalidLink: false,
          rawInvalidParam: null,
          wasLegacyAlias: false,
        };
      }
      return {
        initialOrgId: null,
        isOrgLocked: true,
        isInvalidLink: true,
        rawInvalidParam: String(propOrgId),
        wasLegacyAlias: false,
      };
    }

    // Tryb ogólny (?form=rekrutacja bez podanego parametru &org=) -> formularz otwarty, użytkownik wybiera koło
    const fallbackOrg = orgCtx?.currentOrg?.id || (typeof window !== 'undefined' ? localStorage.getItem('crm_active_org_id') : null) || 'skn_seksuologii';
    const canonicalFallback = resolveCanonicalOrgId(fallbackOrg) || 'skn_seksuologii';
    return {
      initialOrgId: canonicalFallback,
      isOrgLocked: false,
      isInvalidLink: false,
      rawInvalidParam: null,
      wasLegacyAlias: false,
    };
  }, [propOrgId, orgCtx?.currentOrg?.id]);

  const [selectedOrgId, setSelectedOrgId] = useState(initialOrgId || 'skn_seksuologii');

  useEffect(() => {
    if (initialOrgId) {
      setSelectedOrgId(initialOrgId);
      // Automatyczna normalizacja starego/aliasowego linku na kanoniczny ?form=rekrutacja&org=<id>
      if (wasLegacyAlias && typeof window !== 'undefined' && window.history?.replaceState) {
        try {
          const url = new URL(window.location.href);
          ['club', 'club_id', 'organization_id', 'kolo', 'tenant', 'slug'].forEach(k => url.searchParams.delete(k));
          url.searchParams.set('form', 'rekrutacja');
          url.searchParams.set('org', initialOrgId);
          window.history.replaceState({}, '', url.toString());
        } catch {}
      }
    }
  }, [initialOrgId, wasLegacyAlias]);

  const effectiveIsOrgLocked = isOrgLocked && !manualFallbackMode;
  const targetOrgId = selectedOrgId || initialOrgId || 'skn_seksuologii';

  const handleSelectOrg = (newOrgId) => {
    if (effectiveIsOrgLocked) return; // Jeśli formularz ma narzucone koło z linku, zablokuj zmianę
    const canonical = resolveCanonicalOrgId(newOrgId);
    if (!canonical) return;
    setSelectedOrgId(canonical);
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('form', 'rekrutacja');
      url.searchParams.set('org', canonical);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const availableOrgs = useMemo(() => {
    const list = orgCtx?.organizations || DEFAULT_ORGS;
    // Wyłącznie rzeczywiste koła naukowe (brak instancji testowych)
    return list.filter(o => o.id !== 'test' && !o.name?.toLowerCase().includes('test'));
  }, [orgCtx?.organizations]);

  const currentOrgMeta = useMemo(() => {
    return availableOrgs.find(o => o.id === targetOrgId) ||
      availableOrgs[0] ||
      DEFAULT_ORGS[0];
  }, [targetOrgId, availableOrgs]);

  const isDzieciIMlodziez = targetOrgId === 'skn_dzieci_i_mlodziezy' || targetOrgId === 'skn_pdim';
  const isUzaleznienia = targetOrgId === 'uzaleznienia' || targetOrgId === 'sknu';
  const isPsychoonkologia = !isDzieciIMlodziez && (targetOrgId === 'psychoonkologia' || targetOrgId?.includes('psychoonko'));
  const isSeksuologia = !isUzaleznienia && !isPsychoonkologia && !isDzieciIMlodziez;
  const requiresPhone = isUzaleznienia || isDzieciIMlodziez;

  // Opcjonalne statyczne tło graficzne formularza (z public/backgrounds/) z bezpiecznym fallbackiem na gradient CSS
  const configuredBgUrl = useMemo(() => {
    const regOrg = getWskzOrgById(targetOrgId);
    const tenantTheme = getTenantTheme(targetOrgId);
    return regOrg?.formBackground || tenantTheme?.formBackground || null;
  }, [targetOrgId]);

  const [loadedBgUrl, setLoadedBgUrl] = useState(null);

  useEffect(() => {
    if (!configuredBgUrl || typeof window === 'undefined') {
      setLoadedBgUrl(null);
      return;
    }
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (!cancelled && img.naturalWidth > 0) {
        setLoadedBgUrl(configuredBgUrl);
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setLoadedBgUrl(null);
      }
    };
    img.src = configuredBgUrl;
    return () => {
      cancelled = true;
    };
  }, [configuredBgUrl]);

  const hasActiveBgImage = Boolean(configuredBgUrl && loadedBgUrl === configuredBgUrl);

  // Nazwy i etykiety formalne organizacji
  const orgLine1 = 'Studenckie Koło Naukowe';
  const orgLine2 = isDzieciIMlodziez
    ? 'Psychologii Dzieci i Młodzieży'
    : isUzaleznienia
      ? 'Zachowań Ryzykowych i Uzależnień'
      : isPsychoonkologia
        ? 'Psychoonkologii WSKZ'
        : 'Seksuologii WSKZ';
  const orgFullName = currentOrgMeta?.name || `${orgLine1} ${orgLine2}`;
  const orgGenitive = isDzieciIMlodziez
    ? 'Studenckiego Koła Naukowego Psychologii Dzieci i Młodzieży'
    : isUzaleznienia
      ? 'Studenckiego Koła Naukowego Zachowań Ryzykowych i Uzależnień'
      : isPsychoonkologia
        ? 'Studenckiego Koła Naukowego Psychoonkologii WSKZ'
        : 'Studenckiego Koła Naukowego Seksuologii WSKZ';
  const orgBoardName = isDzieciIMlodziez
    ? 'Zarząd SKN Psychologii Dzieci i Młodzieży'
    : isUzaleznienia
      ? 'Zarząd Koła Naukowego Zachowań Ryzykowych i Uzależnień'
      : isPsychoonkologia
        ? 'Zarząd Koła Naukowego Psychoonkologii WSKZ'
        : 'Zarząd SKN Seksuologii';

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    index_number: '',
    field_of_study: 'Psychologia',
    study_year: 'Rok 1, Semestr 1',
    contact_channels: [],
    consent_secret: false,
    consent_discussion: false,
    consent_no_recording: false,
    consent_materials: false,
  });

  const [touched, setTouched] = useState({
    full_name: false,
    email: false,
    phone: false,
    index_number: false,
  });

  const [status, setStatus] = useState({ loading: false, success: false, error: null });
  const [submittedSummary, setSubmittedSummary] = useState(null);
  const [archivalModal, setArchivalModal] = useState({
    isOpen: false,
    matchedRecord: null,
  });

  const handleSwitchOrgAfterSubmission = (newOrgId) => {
    handleSelectOrg(newOrgId);
    if (submittedSummary) {
      setFormData({
        full_name: submittedSummary.fullName,
        email: submittedSummary.email,
        phone: submittedSummary.phone || '',
        index_number: submittedSummary.indexNumber,
        field_of_study: submittedSummary.fieldOfStudy || 'Psychologia',
        study_year: submittedSummary.studyYear || 'Rok 1, Semestr 1',
        contact_channels: submittedSummary.contactChannels || [],
        consent_secret: true,
        consent_discussion: true,
        consent_no_recording: true,
        consent_materials: true,
      });
      setTouched({
        full_name: true,
        email: true,
        phone: true,
        index_number: true,
      });
    }
    setStatus({ loading: false, success: false, error: null });
  };

  // 1. Walidacja numeru indeksu (4-5 cyfr, bez wiodącego 0)
  const indexError = useMemo(() => {
    const val = formData.index_number.trim();
    if (!val) return 'Numer indeksu jest wymagany.';
    if (/^0/.test(val)) {
      return 'Numer indeksu nie może rozpoczynać się od cyfry 0.';
    }
    if (!/^[0-9]+$/.test(val)) {
      return 'Numer indeksu może składać się wyłącznie z cyfr.';
    }
    if (val.length < 4 || val.length > 5) {
      return 'Numer indeksu musi mieć dokładnie 4 lub 5 cyfr (np. 1234 lub 12345).';
    }
    if (!INDEX_REGEX.test(val)) {
      return 'Numer indeksu musi mieć 4 lub 5 cyfr i nie może zaczynać się od zera.';
    }
    return null;
  }, [formData.index_number]);

  // 2. Walidacja struktury adresu e-mail
  const emailError = useMemo(() => {
    const val = formData.email.trim();
    if (!val) return 'Adres e-mail jest wymagany.';
    if (!EMAIL_REGEX.test(val)) {
      return 'Wprowadź prawidłowy adres e-mail (np. imie.nazwisko@student.wskz.pl).';
    }
    return null;
  }, [formData.email]);

  // 2b. Walidacja numeru telefonu - dla SKN Uzależnienia oraz SKN Psychologii Dzieci i Młodzieży (Polska, Europa, USA, Kanada i międzynarodowe)
  const phoneValidation = useMemo(() => {
    if (!requiresPhone) {
      return { isValid: true, error: null, formatted: '', country: null };
    }
    const raw = String(formData.phone || '').trim();
    if (!raw) {
      return {
        isValid: false,
        error: isDzieciIMlodziez
          ? 'Numer telefonu jest wymagany dla SKN Psychologii Dzieci i Młodzieży.'
          : 'Numer telefonu jest wymagany dla Koła Naukowego Uzależnień.',
        formatted: '',
        country: null,
      };
    }

    // Zamiana 00 na + jeśli występuje na początku (np. 0048, 001)
    let str = raw;
    if (str.startsWith('00')) {
      str = '+' + str.slice(2);
    }

    // Usunięcie znaków formatowania (spacje, myślniki, nawiasy, kropki)
    const cleaned = str.replace(/[\s\-\(\)\.]/g, '');

    // Wstępna weryfikacja ogólnego standardu cyfr telefonicznych (od 7 do 15 cyfr, opcjonalny +)
    if (!/^[+]?[0-9]{7,15}$/.test(cleaned)) {
      return {
        isValid: false,
        error: 'Wprowadź poprawny numer telefonu (od 7 do 15 cyfr, dozwolony prefiks kraju ze znakiem +).',
        formatted: '',
        country: null
      };
    }

    // 1. Numer z międzynarodowym prefiksem (+)
    if (cleaned.startsWith('+')) {
      const digitsOnly = cleaned.slice(1);
      // Sortowanie reguł po długości prefiksu malejąco (np. +380 przed +38)
      const sortedRules = [...PHONE_COUNTRY_RULES].sort((a, b) => b.prefixDigits.length - a.prefixDigits.length);
      for (const rule of sortedRules) {
        if (digitsOnly.startsWith(rule.prefixDigits)) {
          let national = digitsOnly.slice(rule.prefixDigits.length);
          // Usunięcie wiodącego 0 w numerach krajowych po prefiksie międzynarodowym (np. +44 079... -> +44 79...), z wyjątkiem Włoch (+39)
          if (rule.prefixDigits !== '39' && national.startsWith('0')) {
            national = national.slice(1);
          }
          const minN = rule.minNational || rule.nationalDigits;
          const maxN = rule.maxNational || rule.nationalDigits;
          if (national.length < minN || national.length > maxN) {
            return {
              isValid: false,
              error: minN === maxN
                ? `Numer dla ${rule.name} (${rule.dial}) musi mieć dokładnie ${minN} cyfr po prefiksie (wprowadzono: ${national.length}).`
                : `Numer dla ${rule.name} (${rule.dial}) musi mieć od ${minN} do ${maxN} cyfr po prefiksie (wprowadzono: ${national.length}).`,
              formatted: '',
              country: rule.name
            };
          }
          return {
            isValid: true,
            error: null,
            formatted: rule.format ? rule.format(national) : `${rule.dial} ${national}`,
            country: rule.name
          };
        }
      }

      // Inny międzynarodowy numer zgodny ze standardem ITU E.164 (od 7 do 15 cyfr)
      return {
        isValid: true,
        error: null,
        formatted: '+' + digitsOnly,
        country: 'Międzynarodowy'
      };
    }

    // 2. Numer bez prefiksu "+" wprowadzony lokalnie:
    // a) Standardowy polski numer 9 cyfr
    if (cleaned.length === 9) {
      if (cleaned.startsWith('0')) {
        return { isValid: false, error: 'Polski 9-cyfrowy numer nie może zaczynać się od cyfry 0.', formatted: '', country: 'Polska' };
      }
      return {
        isValid: true,
        error: null,
        formatted: `+48 ${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6)}`,
        country: 'Polska'
      };
    }

    // b) 10 cyfr bez prefiksu (np. standardowy numer USA / Kanada NANP)
    if (cleaned.length === 10) {
      return {
        isValid: true,
        error: null,
        formatted: `+1 (${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`,
        country: 'USA / Kanada'
      };
    }

    // c) 11 cyfr zaczynające się od 1 (np. 1-212-555-1234 -> USA / Kanada)
    if (cleaned.length === 11 && cleaned.startsWith('1')) {
      const nat = cleaned.slice(1);
      return {
        isValid: true,
        error: null,
        formatted: `+1 (${nat.slice(0, 3)}) ${nat.slice(3, 6)}-${nat.slice(6)}`,
        country: 'USA / Kanada'
      };
    }

    // d) 11 cyfr zaczynające się od 48 (np. 48501234567 -> Polska z kodem kraju)
    if (cleaned.length === 11 && cleaned.startsWith('48')) {
      const nat = cleaned.slice(2);
      return {
        isValid: true,
        error: null,
        formatted: `+48 ${nat.slice(0, 3)} ${nat.slice(3, 6)} ${nat.slice(6)}`,
        country: 'Polska'
      };
    }

    return {
      isValid: false,
      error: 'Wprowadź numer z prefiksem międzynarodowym (np. +1 dla USA/Kanady, +48 dla Polski, +44 dla UK, +49 dla Niemiec) lub 9 cyfr numeru krajowego.',
      formatted: '',
      country: null
    };
  }, [formData.phone, requiresPhone, isDzieciIMlodziez]);

  const phoneError = phoneValidation.error;

  // 3. Sprawdzanie literówek w domenie i generowanie sugestii
  const emailTypoSuggestion = useMemo(() => {
    const val = formData.email.trim().toLowerCase();
    if (!val.includes('@')) return null;

    const parts = val.split('@');
    if (parts.length !== 2) return null;

    const [user, domain] = parts;
    const correctedDomain = DOMAIN_TYPOS[domain];
    if (correctedDomain && correctedDomain !== domain) {
      return `${user}@${correctedDomain}`;
    }
    return null;
  }, [formData.email]);

  // 4. Walidacja imienia i nazwiska
  const fullNameError = useMemo(() => {
    const val = formData.full_name.trim();
    if (!val) return 'Imię i nazwisko jest wymagane.';
    const words = val.split(/\s+/).filter(Boolean);
    if (words.length < 2) {
      return 'Wprowadź pełne imię i nazwisko (np. Anna Kowalska).';
    }
    return null;
  }, [formData.full_name]);

  const handleBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleToggleContactChannel = (channelId) => {
    setFormData(prev => {
      const current = Array.isArray(prev.contact_channels) ? prev.contact_channels : [];
      const exists = current.includes(channelId);
      return {
        ...prev,
        contact_channels: exists
          ? current.filter(c => c !== channelId)
          : [...current, channelId],
      };
    });
  };

  const applyEmailSuggestion = (suggested) => {
    setFormData(prev => ({ ...prev, email: suggested }));
  };

  // Sprawdzenie, czy dany status oznacza rezygnację lub archiwum (Soft Check)
  const isArchivalOrResigned = (statusStr) => {
    if (!statusStr) return false;
    const s = String(statusStr).toLowerCase();
    return s.includes('rezygnacj') || s.includes('archiw');
  };

  // Sprawdzenie, czy status wskazuje na aktywnego lub oczekującego członka
  const isActiveOrPending = (statusStr) => {
    if (!statusStr) return true;
    const s = String(statusStr).toLowerCase();
    if (isArchivalOrResigned(s)) return false;
    if (s.includes('odrzucon')) return false;
    return true;
  };

  // Właściwa funkcja zapisu zgłoszenia do tabeli kwarantanny w Supabase
  const executeSubmission = async ({ isReactivation = false, previousStatus = null } = {}) => {
    if (!VALID_ACTIVE_ORG_IDS.includes(targetOrgId)) {
      setStatus({
        loading: false,
        success: false,
        error: 'Ten link do deklaracji jest nieaktualny — poproś zarząd koła o nowy link.',
      });
      return;
    }

    setStatus({ loading: true, success: false, error: null });

    try {
      const cleanPhone = requiresPhone ? (phoneValidation.formatted || formData.phone.trim()) : null;
      const selectedChannels = Array.isArray(formData.contact_channels) ? formData.contact_channels : [];

      const baseCustomFields = isReactivation
        ? {
            reactivation: true,
            reactivation_date: new Date().toISOString(),
            previous_status: previousStatus || archivalModal.matchedRecord?.status || 'Rezygnacja / Archiwum',
            notes: 'Zgłoszenie powrotne po rezygnacji/archiwum (potwierdzone przez kandydata)',
          }
        : {};

      if (requiresPhone && cleanPhone) {
        baseCustomFields.phone = cleanPhone;
        baseCustomFields.telefon = cleanPhone;
      }

      if (selectedChannels.length > 0) {
        baseCustomFields.contact_channels = selectedChannels;
        baseCustomFields.contact_channels_raw = selectedChannels.join(', ');
      }

      const semMatch = String(formData.study_year || '').match(/semestr\s*(\d{1,2})/i);
      const parsedSemester = semMatch?.[1] ? parseInt(semMatch[1], 10) : 1;
      baseCustomFields.semester = parsedSemester;
      baseCustomFields.study_status_updated_at = new Date().toISOString();

      const payload = {
        organization_id: targetOrgId,
        submission_date: new Date().toISOString(),
        full_name: formData.full_name.trim(),
        email: formData.email.trim().toLowerCase(),
        index_number: formData.index_number.trim(),
        field_of_study: formData.field_of_study || 'Psychologia',
        study_year: formData.study_year || 'Rok 1, Semestr 1',
        consents_ok: true,
        decision_status: 'Oczekuje',
        academic_year: '2026/2027',
        custom_fields: baseCustomFields,
      };

      if (import.meta.env?.DEV) {
        console.log('[SknApplicationForm] Wysyłanie wniosku do bazy dla organizacji:', targetOrgId);
      }

      // Używamy klienta przypiętego do docelowego tenanta (x-organization-id = targetOrgId)
      // ORAZ nie wywołujemy .select() po .insert() (dla anon nie jest wymagane uprawnienie SELECT / RETURNING)
      const tenantSupabase = getSupabaseForOrg(targetOrgId);
      const { error, status: resStatus, statusText } = await tenantSupabase
        .from('quarantine_submissions')
        .insert([payload]);

      if (error) {
        console.error('Błąd Supabase:', error);
        throw error;
      }

      console.log('[SknApplicationForm] Rekord pomyślnie zapisany w bazie Supabase:', { resStatus, statusText, orgId: targetOrgId });

      setSubmittedSummary({
        fullName: formData.full_name.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: cleanPhone,
        contactChannels: selectedChannels,
        indexNumber: formData.index_number.trim(),
        fieldOfStudy: formData.field_of_study || 'Psychologia',
        studyYear: formData.study_year || 'Rok 1, Semestr 1',
        orgId: targetOrgId,
        orgName: orgFullName,
        orgShortName: currentOrgMeta.shortName || currentOrgMeta.tag || 'SKN',
        boardName: orgBoardName,
      });

      setArchivalModal({ isOpen: false, matchedRecord: null });
      setStatus({ loading: false, success: true, error: null });
      setFormData({
        full_name: '',
        email: '',
        phone: '',
        index_number: '',
        field_of_study: 'Psychologia',
        study_year: 'Rok 1, Semestr 1',
        contact_channels: [],
        consent_secret: false,
        consent_discussion: false,
        consent_no_recording: false,
        consent_materials: false,
      });
      setTouched({
        full_name: false,
        email: false,
        phone: false,
        index_number: false,
      });
    } catch (err) {
      console.error('Błąd Supabase:', err);
      const codePart = err?.code ? `[Kod błędu: ${err.code}] ` : '';
      const msgPart = err?.message || err?.details || (typeof err === 'string' ? err : 'Wystąpił błąd podczas zapisywania w bazie Supabase.');
      const hintPart = err?.hint ? ` (${err.hint})` : '';
      const formattedError = `${codePart}${msgPart}${hintPart}`;

      setStatus({
        loading: false,
        success: false,
        error: formattedError,
      });
      throw err;
    }
  };

  // Potwierdzenie powrotu po rezygnacji (kliknięcie „Tak, wyślij deklarację”)
  const handleConfirmReactivation = async () => {
    try {
      await executeSubmission({
        isReactivation: true,
        previousStatus: archivalModal.matchedRecord?.status,
      });
    } catch (err) {
      console.error('Błąd Supabase podczas reaktywacji:', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Oznacz wszystkie pola jako dotknięte, aby uwidocznić ewentualne błędy
    setTouched({
      full_name: true,
      email: true,
      phone: true,
      index_number: true,
    });

    // Weryfikacja poprawności numeru telefonu (dla SKN Uzależnienia oraz SKN PDiM)
    if (requiresPhone && phoneError) {
      setStatus({
        loading: false,
        success: false,
        error: phoneError
      });
      return;
    }

    // Weryfikacja poprawności numeru indeksu
    if (indexError) {
      setStatus({
        loading: false,
        success: false,
        error: indexError
      });
      return;
    }

    // Weryfikacja poprawności adresu e-mail
    if (emailError) {
      setStatus({
        loading: false,
        success: false,
        error: emailError
      });
      return;
    }

    // Weryfikacja imienia i nazwiska
    if (fullNameError) {
      setStatus({
        loading: false,
        success: false,
        error: fullNameError
      });
      return;
    }

    // Walidacja wyboru co najmniej jednego kanału komunikacji
    if (!Array.isArray(formData.contact_channels) || formData.contact_channels.length === 0) {
      setStatus({
        loading: false,
        success: false,
        error: 'Wybierz co najmniej jeden preferowany kanał komunikacji (np. E-mail, WhatsApp lub komunikator wideo).'
      });
      return;
    }

    // Walidacja kompletu oświadczeń
    if (!formData.consent_secret || !formData.consent_discussion || !formData.consent_no_recording || !formData.consent_materials) {
      setStatus({
        loading: false,
        success: false,
        error: 'Musisz zaakceptować wszystkie wymagane oświadczenia i zgody formalne, aby dołączyć do Koła.'
      });
      return;
    }

    setStatus({ loading: true, success: false, error: null });

    const cleanIndex = formData.index_number.trim();
    const cleanEmail = formData.email.trim().toLowerCase();

    try {
      const tenantSupabase = getSupabaseForOrg(targetOrgId);
      // 1. Sprawdzanie duplikatów: najpierw dedykowana, bezpieczna funkcja RPC check_recruitment_candidate
      let rpcHandled = false;
      try {
        const { data: rpcData, error: rpcError } = await tenantSupabase.rpc('check_recruitment_candidate', {
          p_org_id: targetOrgId,
          p_index: cleanIndex,
          p_email: cleanEmail,
        });

        if (!rpcError && rpcData && typeof rpcData === 'object') {
          rpcHandled = true;
          if (rpcData.exists) {
            const statusStr = rpcData.status || 'Aktywny';
            if (isActiveOrPending(statusStr)) {
              setStatus({
                loading: false,
                success: false,
                error: 'Konto z tym numerem indeksu lub adresem e-mail już istnieje w systemie.'
              });
              return;
            }
            if (isArchivalOrResigned(statusStr)) {
              setStatus({ loading: false, success: false, error: null });
              setArchivalModal({
                isOpen: true,
                matchedRecord: {
                  source: rpcData.source === 'members' ? 'Baza członków Koła' : 'Kwarantanna zgłoszeń',
                  status: statusStr,
                  index_number: cleanIndex,
                  email: cleanEmail,
                  full_name: rpcData.full_name || formData.full_name,
                }
              });
              return;
            }
          }
        }
      } catch (errRpc) {
        console.warn('Weryfikacja RPC niedostępna, przejście do zapytania bezpośredniego:', errRpc);
      }

      // 1b. Fallback (gdy RPC nie jest jeszcze wdrożone w Supabase)
      let allMatches = [];
      if (!rpcHandled) {
        const [quarantineRes, membersRes] = await Promise.all([
          tenantSupabase
            .from('quarantine_submissions')
            .select('id, index_number, email, decision_status, submission_date, full_name, organization_id')
            .eq('organization_id', targetOrgId)
            .or(`index_number.eq.${cleanIndex},email.ilike.${cleanEmail}`),
          tenantSupabase
            .from('members')
            .select('id, index_number, email, activity_status, full_name, organization_id')
            .eq('organization_id', targetOrgId)
            .or(`index_number.eq.${cleanIndex},email.ilike.${cleanEmail}`)
        ]);

        if (quarantineRes.error) {
          console.warn('Uwaga przy zapytaniu kwarantanny Supabase:', quarantineRes.error);
        }
        if (membersRes.error) {
          console.warn('Uwaga przy zapytaniu bazy members Supabase:', membersRes.error);
        }

        const qRecords = (quarantineRes.data || []).map(r => ({
          source: 'Kwarantanna zgłoszeń',
          status: r.decision_status || 'Oczekuje',
          index_number: r.index_number,
          email: r.email,
          full_name: r.full_name,
          raw: r
        }));

        const mRecords = (membersRes.data || []).map(r => ({
          source: 'Baza członków Koła',
          status: r.activity_status || 'Aktywny',
          index_number: r.index_number,
          email: r.email,
          full_name: r.full_name,
          raw: r
        }));

        allMatches = [...qRecords, ...mRecords];
      }

      // Sprawdzenie lokalnej pamięci podręcznej członków (cache CRM offline / sesja)
      let localMatching = [];
      try {
        const localKeys = [
          `crm_czlonkowie_${targetOrgId}`,
          `crm_members_${targetOrgId}`,
          'crm_czlonkowie',
          'crm_members',
        ];
        for (const k of localKeys) {
          const raw = localStorage.getItem(k);
          if (raw) {
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) {
              const matched = arr.filter(m => {
                const matchOrg = !m.organization_id || m.organization_id === targetOrgId;
                const matchIdx = m.index_number && String(m.index_number).trim() === cleanIndex;
                const matchMail = m.email && String(m.email).trim().toLowerCase() === cleanEmail;
                return matchOrg && (matchIdx || matchMail);
              });
              if (matched.length > 0) {
                localMatching = [...localMatching, ...matched.map(m => ({
                  source: 'Pamięć lokalna CRM',
                  status: m.status || m.membership_status || m.activity_status || 'Aktywny',
                  index_number: m.index_number,
                  email: m.email,
                  full_name: m.full_name || m.name,
                }))];
              }
            }
          }
        }
      } catch (errLocal) {
        console.warn('Błąd odczytu lokalnej bazy członków:', errLocal);
      }

      allMatches = [...allMatches, ...localMatching];

      // 2. Obsługa aktywnego duplikatu:
      // Jeśli dany indeks/e-mail już istnieje i jest aktywny (lub oczekuje), zablokować wysyłkę
      const activeMatch = allMatches.find(m => isActiveOrPending(m.status));
      if (activeMatch) {
        setStatus({
          loading: false,
          success: false,
          error: 'Konto z tym numerem indeksu lub adresem e-mail już istnieje w systemie.'
        });
        return;
      }

      // 3. Obsługa powrotu po rezygnacji (Soft Check):
      // Jeśli system wykryje, że osoba o takim indeksie/e-mailu istnieje, ale ma status Rezygnacja lub Archiwum
      const archivalMatch = allMatches.find(m => isArchivalOrResigned(m.status));
      if (archivalMatch) {
        setStatus({ loading: false, success: false, error: null });
        setArchivalModal({
          isOpen: true,
          matchedRecord: archivalMatch
        });
        return;
      }

      // 4. Jeśli brak duplikatów - wysyłamy nowe zgłoszenie do kwarantanny
      await executeSubmission({ isReactivation: false });

    } catch (err) {
      console.error('Błąd Supabase:', err);
      const codePart = err?.code ? `[Kod błędu: ${err.code}] ` : '';
      const msgPart = err?.message || err?.details || (typeof err === 'string' ? err : 'Wystąpił błąd podczas przesyłania formularza. Spróbuj ponownie.');
      const hintPart = err?.hint ? ` (${err.hint})` : '';
      setStatus({
        loading: false,
        success: false,
        error: `${codePart}${msgPart}${hintPart}`,
      });
    }
  };

  const themeClasses = useMemo(() => {
    if (isUzaleznienia) {
      return {
        bg: 'bg-[#f0f6f4] bg-gradient-to-b from-[#f4f8f6] via-[#edf5f2] to-[#e4efeb] selection:bg-teal-600 selection:text-white',
        card: 'shadow-teal-950/10 border border-teal-100/90 ring-1 ring-teal-900/5',
        badge: 'bg-teal-50 text-teal-800 border border-teal-200/90',
        title: 'text-teal-950',
        accentBtn: 'bg-teal-600 hover:bg-teal-700 shadow-teal-200',
        submitBtn: 'bg-gradient-to-r from-teal-600 via-teal-700 to-emerald-700 hover:from-teal-700 hover:to-emerald-800 shadow-xl shadow-teal-600/25 hover:shadow-teal-600/35',
        successBox: 'bg-gradient-to-br from-teal-50/80 via-white to-emerald-50/50 border-teal-200 text-teal-950 shadow-teal-500/10',
        successIcon: 'bg-gradient-to-tr from-teal-500 to-emerald-600 shadow-teal-500/30',
        successBadge: 'bg-teal-100 text-teal-800 border-teal-300',
      };
    }
    if (isPsychoonkologia) {
      return {
        bg: 'bg-[#faf5ff] bg-gradient-to-b from-[#fdfaff] via-[#f7f0fc] to-[#efe5f7] selection:bg-purple-600 selection:text-white',
        card: 'shadow-purple-950/10 border border-purple-100/90 ring-1 ring-purple-900/5',
        badge: 'bg-purple-50 text-purple-800 border border-purple-200/90',
        title: 'text-purple-950',
        accentBtn: 'bg-purple-600 hover:bg-purple-700 shadow-purple-200',
        submitBtn: 'bg-gradient-to-r from-purple-600 via-purple-700 to-indigo-700 hover:from-purple-700 hover:to-indigo-800 shadow-xl shadow-purple-600/25 hover:shadow-purple-600/35',
        successBox: 'bg-gradient-to-br from-purple-50/80 via-white to-indigo-50/50 border-purple-200 text-purple-950 shadow-purple-500/10',
        successIcon: 'bg-gradient-to-tr from-purple-500 to-indigo-600 shadow-purple-500/30',
        successBadge: 'bg-purple-100 text-purple-800 border-purple-300',
      };
    }
    if (isDzieciIMlodziez) {
      return {
        bg: 'bg-[#fffbeb] bg-gradient-to-b from-[#fffdf7] via-[#fffbeb] to-[#fef3c7] selection:bg-amber-600 selection:text-white',
        card: 'shadow-amber-950/10 border border-amber-200/90 ring-1 ring-amber-900/5',
        badge: 'bg-amber-50 text-amber-800 border border-amber-200/90',
        title: 'text-amber-950',
        accentBtn: 'bg-amber-600 hover:bg-amber-700 shadow-amber-200',
        submitBtn: 'bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 hover:from-amber-700 hover:to-orange-700 shadow-xl shadow-amber-600/25 hover:shadow-amber-600/35',
        successBox: 'bg-gradient-to-br from-amber-50/80 via-white to-orange-50/50 border-amber-200 text-amber-950 shadow-amber-500/10',
        successIcon: 'bg-gradient-to-tr from-amber-500 to-orange-600 shadow-amber-500/30',
        successBadge: 'bg-amber-100 text-amber-800 border-amber-300',
      };
    }
    // Domyślny: SKN Seksuologii
    return {
      bg: 'bg-[#eef4f8] bg-gradient-to-b from-[#f1f6fa] via-[#eef4f8] to-[#e4eef6] selection:bg-indigo-600 selection:text-white',
      card: 'shadow-sky-950/10 border border-sky-100/90 ring-1 ring-slate-900/5',
      badge: 'bg-indigo-50 text-indigo-700 border border-indigo-200/80',
      title: 'text-slate-950',
      accentBtn: 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200',
      submitBtn: 'bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-700 hover:from-indigo-700 hover:to-purple-800 shadow-xl shadow-indigo-500/25 hover:shadow-indigo-500/35',
      successBox: 'bg-gradient-to-br from-emerald-50/80 via-white to-emerald-50/50 border-emerald-200 text-emerald-900 shadow-emerald-500/10',
      successIcon: 'bg-gradient-to-tr from-emerald-500 to-teal-500 shadow-emerald-500/30',
      successBadge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    };
  }, [isUzaleznienia, isPsychoonkologia, isDzieciIMlodziez]);

  // Blokada formularza na wejściu, gdy link zawiera nieistniejący/archiwalny identyfikator koła
  if (isInvalidLink && !manualFallbackMode) {
    const handleOpenManualSelector = () => {
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        try {
          const url = new URL(window.location.href);
          ['org', 'club', 'club_id', 'organization_id', 'kolo', 'tenant', 'slug'].forEach(k => url.searchParams.delete(k));
          url.searchParams.set('form', 'rekrutacja');
          url.hash = '';
          window.history.replaceState({}, '', url.toString());
        } catch {}
      }
      setSelectedOrgId('skn_seksuologii');
      setManualFallbackMode(true);
    };

    return (
      <div className="min-h-screen w-full max-w-full overflow-x-hidden py-10 px-4 flex items-center justify-center font-sans bg-[#eef4f8] bg-gradient-to-b from-[#f1f6fa] via-[#eef4f8] to-[#e4eef6]">
        <div className="max-w-xl w-full bg-white rounded-[28px] shadow-2xl border border-amber-200/80 p-8 sm:p-10 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shadow-xs">
            <AlertCircle className="w-9 h-9" />
          </div>
          <div className="space-y-2.5">
            <span className="inline-block px-3.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200">
              Nieaktualny link rekrutacyjny
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Ten link do deklaracji jest nieaktualny
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Otwarty adres zawiera nieaktualny lub nieprawidłowy identyfikator koła naukowego
              {rawInvalidParam ? (
                <> (<code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-mono">{rawInvalidParam}</code>)</>
              ) : null}
              . Poproś zarząd wybranego koła o nowy link albo wybierz aktywne koło naukowe ręcznie poniżej.
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleOpenManualSelector}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-lg shadow-indigo-500/20 transition cursor-pointer"
            >
              <span>Wybierz koło naukowe ręcznie</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen w-full max-w-full overflow-x-hidden py-6 sm:py-12 md:py-16 px-3 sm:px-6 lg:px-8 flex items-center justify-center font-sans relative ${
        hasActiveBgImage ? 'bg-cover bg-center bg-fixed' : themeClasses.bg
      }`}
      style={hasActiveBgImage ? { backgroundImage: `url("${configuredBgUrl}")` } : undefined}
    >
      {hasActiveBgImage && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-white/35 backdrop-blur-[1px] pointer-events-none"
        />
      )}
      <div
        className={`max-w-3xl w-full rounded-[24px] sm:rounded-[32px] overflow-hidden p-4 sm:p-8 md:p-12 transition-all relative z-10 ${
          hasActiveBgImage ? 'bg-white/95 backdrop-blur-md shadow-xl' : 'bg-white shadow-2xl'
        } ${themeClasses.card}`}
      >

        {/* Nagłówek */}
        <div className="text-center mb-10 sm:mb-12">
          <div className="mb-3.5 flex items-center justify-center gap-2 flex-wrap">
            <span className={`inline-block px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-bold tracking-wider uppercase shadow-2xs whitespace-nowrap ${themeClasses.badge}`}>
              Oficjalna rekrutacja • Rok akademicki 2026/2027
            </span>
            <span className="inline-block px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-slate-100 text-slate-800 border border-slate-300/80 shadow-2xs">
              {currentOrgMeta.shortName || currentOrgMeta.tag || 'SKN'}
            </span>
          </div>

          <div className="space-y-1">
            <h1 className="text-base sm:text-xl md:text-2xl font-extrabold text-slate-800 tracking-tight leading-tight">
              {orgLine1}
            </h1>
            <h2 className={`text-xl sm:text-3xl md:text-4xl lg:text-[34px] font-black tracking-tight leading-tight ${themeClasses.title}`}>
              {orgLine2}
            </h2>
          </div>

          <p className="mt-4 text-slate-700 font-semibold text-xs sm:text-sm md:text-base tracking-tight">
            Oficjalna Deklaracja Członkowska oraz Oświadczenia Formalne dla Studentów Psychologii WSKZ
          </p>

          {/* Dedykowany selektor kół: widoczny WYŁĄCZNIE w trybie ogólnym (?form=rekrutacja bez parametru &org=) */}
          {!effectiveIsOrgLocked && (
            <div className="mt-5 inline-flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/90 shadow-inner max-w-full flex-wrap justify-center">
              <span className="text-[10px] font-bold text-slate-500 uppercase px-2 tracking-wider">
                Aplikujesz do:
              </span>
              {availableOrgs.map((o) => {
                const isSelected = o.id === targetOrgId;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => handleSelectOrg(o.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-sm border border-slate-300 scale-[1.02]'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-white/60'
                    }`}
                    title={`Przełącz formularz na ${o.name}`}
                  >
                    {o.shortName || o.tag || o.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {status.success ? (
          <div className={`border rounded-3xl p-6 sm:p-10 md:p-12 text-center animate-in zoom-in-95 duration-200 shadow-xl space-y-6 ${themeClasses.successBox}`}>
            <div className={`w-20 h-20 text-white rounded-3xl flex items-center justify-center mx-auto shadow-lg ${themeClasses.successIcon}`}>
              <CheckCircle2 size={44} strokeWidth={2.3} />
            </div>

            <div className="space-y-2">
              <span className={`inline-block px-3.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${themeClasses.successBadge}`}>
                Zgłoszenie zarejestrowane
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Deklaracja została pomyślnie przyjęta!
              </h3>
            </div>

            {/* Karta potwierdzenia organizacji docelowej */}
            <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-sm max-w-lg mx-auto text-left space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Zarejestrowano dla koła naukowego:
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${themeClasses.badge}`}>
                  {submittedSummary?.orgShortName || currentOrgMeta.shortName || 'SKN'}
                </span>
              </div>

              <div className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <span className="text-xl">
                  {isPsychoonkologia ? '🎗️' : isUzaleznienia ? '🏷️' : '💚'}
                </span>
                <span>{submittedSummary?.orgName || orgFullName}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Kandydat:</span>
                  <span className="font-bold text-slate-800">{submittedSummary?.fullName || 'Student'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Nr indeksu:</span>
                  <span className="font-mono font-bold text-slate-800">{submittedSummary?.indexNumber || '—'}</span>
                </div>
                <div className={submittedSummary?.phone ? "sm:col-span-1" : "sm:col-span-2"}>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">E-mail:</span>
                  <span className="font-semibold text-slate-700">{submittedSummary?.email || '—'}</span>
                </div>
                {submittedSummary?.phone && (
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Nr telefonu:</span>
                    <span className="font-mono font-bold text-teal-800">{submittedSummary.phone}</span>
                  </div>
                )}
              </div>
            </div>

            <p className="text-slate-600 max-w-md mx-auto text-xs sm:text-sm leading-relaxed">
              Twoje zgłoszenie trafiło do systemu kwarantanny koła <strong>{submittedSummary?.orgName || orgFullName}</strong> i oczekuje na weryfikację przez {submittedSummary?.boardName || orgBoardName}.
            </p>

            {/* Sekcja szybkiej korekty koła - widoczna WYŁĄCZNIE gdy formularz nie ma narzuconego koła w linku */}
            {!effectiveIsOrgLocked && (
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 border border-slate-200/90 max-w-lg mx-auto text-left space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <AlertCircle size={15} className="text-amber-500 shrink-0" />
                  <span>Chciałeś/-aś aplikować do innego Koła Naukowego?</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-normal">
                  Jeśli przez pomyłkę wybrano niewłaściwe koło, kliknij poniżej, aby natychmiast złożyć deklarację do właściwego koła (Twoje dane i zgody zostaną zachowane):
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {availableOrgs
                    .filter(o => o.id !== targetOrgId)
                    .map(otherOrg => {
                      const isOtherPsycho = otherOrg.id === 'psychoonkologia';
                      const isOtherUzal = otherOrg.id === 'uzaleznienia';
                      const icon = isOtherPsycho ? '🎗️' : isOtherUzal ? '🏷️' : '💚';
                      return (
                        <button
                          key={otherOrg.id}
                          type="button"
                          onClick={() => handleSwitchOrgAfterSubmission(otherOrg.id)}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <span>{icon}</span>
                          <span>Złóż do {otherOrg.shortName || otherOrg.name}</span>
                          <ArrowRight size={13} className="text-slate-400" />
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => setStatus({ loading: false, success: false, error: null })}
                className={`px-6 py-3 text-white font-bold text-xs rounded-xl transition shadow-md cursor-pointer inline-flex items-center gap-2 ${themeClasses.accentBtn}`}
              >
                <RotateCcw size={14} />
                <span>Złóż nową deklarację</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-8">

            {/* Główny baner błędu */}
            {status.error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3.5 rounded-2xl text-sm font-medium flex items-center gap-2.5 animate-in fade-in shadow-2xs">
                <AlertCircle size={18} className="shrink-0 text-rose-600" />
                <span>{status.error}</span>
              </div>
            )}

            {/* 1. Wybór Koła Naukowego - widoczny WYŁĄCZNIE w trybie ogólnym (?form=rekrutacja bez &org=) */}
            {!effectiveIsOrgLocked && (
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-black flex items-center gap-2">
                    <ShieldCheck size={16} className={isPsychoonkologia ? 'text-purple-600' : isUzaleznienia ? 'text-teal-600' : 'text-indigo-600'} />
                    <span>1. Wybierz Koło Naukowe, do którego aplikujesz *</span>
                  </h2>
                  <span className="text-[11px] text-slate-500 font-medium">Kliknij wybrane koło</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {availableOrgs.map((org) => {
                    const isSelected = org.id === targetOrgId;
                    const isPsycho = org.id === 'psychoonkologia';
                    const isUzal = org.id === 'uzaleznienia';

                    const icon = isPsycho ? '🎗️' : isUzal ? '🏷️' : '💚';
                    const activeCardClass = isPsycho
                      ? 'border-purple-500 bg-purple-50/70 ring-2 ring-purple-400/40 shadow-md shadow-purple-500/10'
                      : isUzal
                        ? 'border-teal-500 bg-teal-50/70 ring-2 ring-teal-400/40 shadow-md shadow-teal-500/10'
                        : 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-400/40 shadow-md shadow-indigo-500/10';

                    return (
                      <button
                        key={org.id}
                        type="button"
                        onClick={() => handleSelectOrg(org.id)}
                        className={`relative p-3.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? activeCardClass
                            : 'border-slate-200 bg-white hover:bg-slate-50/80 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <span className="text-xl leading-none">{icon}</span>
                          <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                            isSelected
                              ? isPsycho
                                ? 'bg-purple-600 border-purple-600 text-white'
                                : isUzal
                                  ? 'bg-teal-600 border-teal-600 text-white'
                                  : 'bg-indigo-600 border-indigo-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}>
                            {isSelected && <Check size={12} strokeWidth={3} />}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-bold text-slate-900 leading-tight">
                            {org.shortName || org.tag || org.name}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-1 line-clamp-2 leading-snug">
                            {org.name}
                          </div>
                        </div>

                        {isSelected && (
                          <div className="mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                            <span className={isPsycho ? 'text-purple-700' : isUzal ? 'text-teal-700' : 'text-indigo-700'}>
                              Wybrane koło
                            </span>
                            <span className="text-slate-400">Aktywne</span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Dane Osobowe */}
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-black flex items-center gap-2">
                  <GraduationCap size={16} className={isPsychoonkologia ? 'text-purple-600' : isUzaleznienia ? 'text-teal-600' : 'text-indigo-600'} />
                  <span>{effectiveIsOrgLocked ? '1. Dane kandydata / studenta' : '2. Dane kandydata / studenta'}</span>
                </h2>
                <span className="text-[11px] text-slate-500 font-medium">* Pola wymagane</span>
              </div>

              {/* Informacyjny boks z wybraną organizacją */}
              <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-200/80 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-base">{isPsychoonkologia ? '🎗️' : isUzaleznienia ? '🏷️' : '💚'}</span>
                  <span className="text-slate-600">
                    Aplikujesz do: <strong className="text-slate-900">{orgFullName}</strong>
                  </span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${themeClasses.badge}`}>
                  {currentOrgMeta.shortName || 'SKN'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                
                {/* Imię i Nazwisko */}
                <div>
                  <label className="block text-xs font-semibold text-black uppercase tracking-wider mb-2">
                    Imię i Nazwisko *
                  </label>
                  <input
                    type="text"
                    name="full_name"
                    required
                    value={formData.full_name}
                    onChange={handleChange}
                    onBlur={() => handleBlur('full_name')}
                    placeholder="np. Anna Kowalska"
                    className={`w-full px-4 py-3.5 rounded-2xl border text-slate-900 text-sm font-medium transition-all duration-200 shadow-2xs outline-none ${
                      touched.full_name && fullNameError
                        ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:bg-white focus:ring-4 focus:ring-rose-400/25 focus:shadow-lg focus:shadow-rose-500/10'
                        : 'border-slate-300 bg-slate-50/50 hover:border-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-400/25 focus:shadow-lg focus:shadow-indigo-500/15'
                    }`}
                  />
                  {touched.full_name && fullNameError && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600 font-medium">
                      <AlertCircle size={13} className="shrink-0 text-rose-500" />
                      <span>{fullNameError}</span>
                    </div>
                  )}
                </div>

                {/* Adres E-mail z filtrem literówek */}
                <div>
                  <label className="block text-xs font-semibold text-black uppercase tracking-wider mb-2">
                    Adres E-mail *
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={() => handleBlur('email')}
                    placeholder="nazwa@student.wskz.pl"
                    className={`w-full px-4 py-3.5 rounded-2xl border text-slate-900 text-sm font-medium transition-all duration-200 shadow-2xs outline-none ${
                      touched.email && emailError
                        ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:bg-white focus:ring-4 focus:ring-rose-400/25 focus:shadow-lg focus:shadow-rose-500/10'
                        : 'border-slate-300 bg-slate-50/50 hover:border-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-400/25 focus:shadow-lg focus:shadow-indigo-500/15'
                    }`}
                  />

                  {/* Komunikat błędu e-mail */}
                  {touched.email && emailError && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600 font-medium">
                      <AlertCircle size={13} className="shrink-0 text-rose-500" />
                      <span>{emailError}</span>
                    </div>
                  )}

                  {/* Inteligentna sugestia literówki w domenie */}
                  {emailTypoSuggestion && (
                    <div className="mt-2 p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2 shadow-2xs animate-in fade-in">
                      <div className="flex items-center gap-1.5">
                        <Sparkles size={14} className="shrink-0 text-amber-600" />
                        <span>Czy miałeś na myśli: <strong className="font-semibold text-amber-950">{emailTypoSuggestion}</strong>?</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyEmailSuggestion(emailTypoSuggestion)}
                        className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] transition cursor-pointer flex items-center gap-1 shrink-0"
                      >
                        <Check size={12} strokeWidth={2.5} />
                        <span>Popraw</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Numer Indeksu z rygorystyczną walidacją 4-5 cyfr bez 0 */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-semibold text-black uppercase tracking-wider">
                      Numer Indeksu *
                    </label>
                    <span className="text-[11px] text-slate-500 font-mono">
                      4 lub 5 cyfr (np. 12345)
                    </span>
                  </div>
                  <input
                    type="text"
                    name="index_number"
                    required
                    maxLength={5}
                    value={formData.index_number}
                    onChange={handleChange}
                    onBlur={() => handleBlur('index_number')}
                    placeholder="np. 12345"
                    className={`w-full px-4 py-3.5 rounded-2xl border text-slate-900 font-mono text-sm transition-all duration-200 shadow-2xs outline-none ${
                      touched.index_number && indexError
                        ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:bg-white focus:ring-4 focus:ring-rose-400/25 focus:shadow-lg focus:shadow-rose-500/10'
                        : formData.index_number && !indexError
                        ? 'border-emerald-400 bg-emerald-50/30 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-400/25 focus:shadow-lg focus:shadow-emerald-500/10'
                        : 'border-slate-300 bg-slate-50/50 hover:border-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-400/25 focus:shadow-lg focus:shadow-indigo-500/15'
                    }`}
                  />
                  {/* Komunikat o błędzie formatu indeksu */}
                  {touched.index_number && indexError ? (
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600 font-medium">
                      <AlertCircle size={13} className="shrink-0 text-rose-500" />
                      <span>{indexError}</span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 mt-1">
                      Oficjalny numer albumu/indeksu bez wiodącego zera.
                    </p>
                  )}
                </div>

                {/* Numer Telefonu - WIDOCZNY DLA KOŁA NAUKOWEGO UZALEŻNIEŃ ORAZ SKN PDiM */}
                {requiresPhone && (
                  <div className="animate-in fade-in duration-200">
                    <div className="flex items-center justify-between mb-2">
                      <label className={`block text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                        isDzieciIMlodziez ? 'text-amber-950' : 'text-teal-950'
                      }`}>
                        <Phone size={13} className={isDzieciIMlodziez ? 'text-amber-600' : 'text-teal-600'} />
                        <span>Numer Telefonu *</span>
                        <span className={`text-[10px] font-bold border px-1.5 py-0.2 rounded-md ${
                          isDzieciIMlodziez
                            ? 'text-amber-800 bg-amber-100/90 border-amber-200'
                            : 'text-teal-700 bg-teal-100/90 border-teal-200'
                        }`}>
                          {isDzieciIMlodziez ? 'SKN PDiM' : 'SKN Uzależnienia'}
                        </span>
                      </label>
                      <span className={`text-[11px] font-mono ${isDzieciIMlodziez ? 'text-amber-700' : 'text-teal-700'}`}>
                        Polska, Europa, USA / Kanada
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        type="tel"
                        name="phone"
                        required
                        value={formData.phone}
                        onChange={handleChange}
                        onBlur={() => handleBlur('phone')}
                        placeholder="np. 501 234 567 lub +1 202 555 0125"
                        className={`w-full px-4 py-3.5 rounded-2xl border text-slate-900 text-sm font-medium transition-all duration-200 shadow-2xs outline-none ${
                          touched.phone && phoneError
                            ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:bg-white focus:ring-4 focus:ring-rose-400/25 focus:shadow-lg focus:shadow-rose-500/10'
                            : formData.phone && phoneValidation.isValid
                            ? 'border-teal-500 bg-teal-50/30 focus:border-teal-600 focus:bg-white focus:ring-4 focus:ring-teal-400/25 focus:shadow-lg focus:shadow-teal-500/10'
                            : 'border-slate-300 bg-slate-50/50 hover:border-teal-400 focus:bg-white focus:border-teal-500 focus:ring-4 focus:ring-teal-400/25 focus:shadow-lg focus:shadow-teal-500/15'
                        }`}
                      />
                      {formData.phone && phoneValidation.isValid && (
                        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center gap-1 text-teal-700 bg-teal-100/90 border border-teal-300 px-2 py-0.5 rounded-lg text-xs font-bold">
                          <Check size={12} strokeWidth={3} />
                          <span>{phoneValidation.country ? `${phoneValidation.country}` : 'Poprawny'}</span>
                        </div>
                      )}
                    </div>

                    {/* Komunikat o błędzie lub podgląd sformatowanego numeru */}
                    {touched.phone && phoneError ? (
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600 font-medium">
                        <AlertCircle size={13} className="shrink-0 text-rose-500" />
                        <span>{phoneError}</span>
                      </div>
                    ) : phoneValidation.formatted ? (
                      <p className="text-[11px] text-teal-700 mt-1 flex items-center gap-1 font-medium flex-wrap">
                        <span>Format zapisu:</span>
                        <strong className="font-mono text-teal-900 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200">
                          {phoneValidation.formatted}
                        </strong>
                        {phoneValidation.country && (
                          <span className="text-[10px] text-teal-800 bg-teal-100/60 px-1.5 py-0.5 rounded">
                            ({phoneValidation.country})
                          </span>
                        )}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Podaj numer krajowy (9 cyfr) lub międzynarodowy z prefiksem (np. +1 dla USA/Kanady, +44, +49 itp.).
                      </p>
                    )}
                  </div>
                )}

                {/* Kierunek i Rok/Semestr Studiów */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-black uppercase tracking-wider mb-2">
                      Kierunek Studiów *
                    </label>
                    <select
                      name="field_of_study"
                      value={formData.field_of_study}
                      onChange={handleChange}
                      className={`w-full px-4 py-3.5 rounded-2xl border text-black text-sm font-semibold transition-all duration-200 shadow-2xs outline-none cursor-pointer ${
                        isUzaleznienia
                          ? 'border-slate-300 bg-slate-50/50 hover:border-teal-400 focus:bg-white focus:border-teal-500 focus:ring-4 focus:ring-teal-400/25 focus:shadow-lg focus:shadow-teal-500/15'
                          : 'border-slate-300 bg-slate-50/50 hover:border-indigo-400 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-400/25 focus:shadow-lg focus:shadow-indigo-500/15'
                      }`}
                    >
                      {RECRUITMENT_STUDY_FIELDS.map(field => (
                        <option key={field} value={field}>{field}</option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Wybierz kierunek studiów w Wydziale Psychologii WSKZ.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-black uppercase tracking-wider mb-2">
                      Rok / Semestr *
                    </label>
                    <select
                      name="study_year"
                      value={formData.study_year}
                      onChange={handleChange}
                      className="w-full px-4 py-3.5 rounded-2xl border border-slate-300 bg-slate-50/50 hover:border-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-400/25 focus:shadow-lg focus:shadow-indigo-500/15 text-black text-sm font-semibold transition-all duration-200 shadow-2xs outline-none cursor-pointer"
                    >
                      <option value="Rok 1, Semestr 1">Rok 1, Semestr 1</option>
                      <option value="Rok 1, Semestr 2">Rok 1, Semestr 2</option>
                      <option value="Rok 2, Semestr 3">Rok 2, Semestr 3</option>
                      <option value="Rok 2, Semestr 4">Rok 2, Semestr 4</option>
                      <option value="Rok 3, Semestr 5">Rok 3, Semestr 5</option>
                      <option value="Rok 3, Semestr 6">Rok 3, Semestr 6</option>
                      <option value="Rok 4, Semestr 7">Rok 4, Semestr 7</option>
                      <option value="Rok 4, Semestr 8">Rok 4, Semestr 8</option>
                      <option value="Rok 5, Semestr 9">Rok 5, Semestr 9</option>
                      <option value="Rok 5, Semestr 10">Rok 5, Semestr 10</option>
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Wybierz swój aktualny semestr nauki na kierunku Psychologia.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Preferowane kanały komunikacji (spotkania online + bieżący kontakt) */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 flex-wrap gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-black flex items-center gap-2">
                  <MessageSquare size={16} className={isDzieciIMlodziez ? 'text-amber-600' : isPsychoonkologia ? 'text-purple-600' : isUzaleznienia ? 'text-teal-600' : 'text-indigo-600'} />
                  <span>{effectiveIsOrgLocked ? '2. Preferowane kanały komunikacji *' : '3. Preferowane kanały komunikacji *'}</span>
                </h2>
                <span className="text-[11px] text-slate-500 font-medium">
                  Wybierz min. 1 kanał (spotkania odbywają się online)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {CONTACT_CHANNELS_OPTIONS.map((ch) => {
                  const isChecked = Array.isArray(formData.contact_channels) && formData.contact_channels.includes(ch.id);
                  const selectedRing = isDzieciIMlodziez
                    ? 'bg-amber-50/80 border-amber-300 ring-2 ring-amber-200/70'
                    : isUzaleznienia
                      ? 'bg-teal-50/80 border-teal-300 ring-2 ring-teal-200/70'
                      : isPsychoonkologia
                        ? 'bg-purple-50/80 border-purple-300 ring-2 ring-purple-200/70'
                        : 'bg-indigo-50/80 border-indigo-300 ring-2 ring-indigo-200/70';
                  const checkBg = isDzieciIMlodziez
                    ? 'bg-amber-600 text-white'
                    : isUzaleznienia
                      ? 'bg-teal-600 text-white'
                      : isPsychoonkologia
                        ? 'bg-purple-600 text-white'
                        : 'bg-indigo-600 text-white';

                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleToggleContactChannel(ch.id)}
                      className={`p-3.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer flex items-start justify-between gap-2.5 select-none ${
                        isChecked
                          ? `${selectedRing} shadow-sm`
                          : 'bg-white hover:bg-slate-50/80 border-slate-200/90 hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-xs leading-snug">
                          {ch.label}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                          {ch.desc}
                        </p>
                      </div>
                      <div className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                        isChecked ? checkBg : 'border-2 border-slate-300 bg-white'
                      }`}>
                        {isChecked && <Check size={12} strokeWidth={3} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Oświadczenia i Zgody Formalne */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-black flex items-center gap-2">
                  <ShieldCheck size={16} className={isDzieciIMlodziez ? 'text-amber-600' : isPsychoonkologia ? 'text-purple-600' : isUzaleznienia ? 'text-teal-600' : 'text-indigo-600'} />
                  <span>{effectiveIsOrgLocked ? '3. Oświadczenia formalne i regulaminowe (Wszystkie wymagane)' : '4. Oświadczenia formalne i regulaminowe (Wszystkie wymagane)'}</span>
                </h2>
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${
                  isUzaleznienia
                    ? 'text-teal-800 bg-teal-50 border-teal-200'
                    : 'text-indigo-700 bg-indigo-50 border-indigo-200'
                }`}>
                  Wymóg członkostwa
                </span>
              </div>

              {/* Zgoda 1: Poufność */}
              <div
                onClick={() => setFormData(prev => ({ ...prev, consent_secret: !prev.consent_secret }))}
                className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 flex items-start gap-4 cursor-pointer select-none ${
                  formData.consent_secret
                    ? isUzaleznienia
                      ? 'bg-gradient-to-r from-teal-50/90 via-emerald-50/40 to-teal-50/70 border-teal-300 ring-2 ring-teal-200/70 shadow-md shadow-teal-100/50'
                      : 'bg-gradient-to-r from-indigo-50/90 via-purple-50/40 to-indigo-50/70 border-indigo-300 ring-2 ring-indigo-200/70 shadow-md shadow-indigo-100/50'
                    : 'bg-white hover:bg-slate-50/80 border-slate-200/90 hover:border-slate-300 shadow-2xs'
                }`}
              >
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                  formData.consent_secret
                    ? isUzaleznienia
                      ? 'bg-gradient-to-tr from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-500/30'
                      : 'bg-gradient-to-tr from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/30'
                    : 'bg-slate-100 text-slate-500 border border-slate-200/80'
                }`}>
                  <Lock size={24} strokeWidth={2.2} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-slate-900 text-sm tracking-tight mb-1">
                    Klauzula Poufności i Dyskrecji
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Zobowiązuję się do zachowania bezwzględnej tajemnicy w odniesieniu do wszelkich informacji o charakterze wrażliwym, przypadków klinicznych, opisów pacjentów oraz dyskusji prowadzonych podczas spotkań i warsztatów {orgGenitive}.
                  </p>
                </div>
                <div className="pt-1 shrink-0">
                  <div className={`w-6 h-6 rounded-xl flex items-center justify-center transition-all ${
                    formData.consent_secret
                      ? isUzaleznienia
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'bg-indigo-600 text-white shadow-xs'
                      : isUzaleznienia
                        ? 'border-2 border-slate-300 bg-white hover:border-teal-400'
                        : 'border-2 border-slate-300 bg-white hover:border-indigo-400'
                  }`}>
                    {formData.consent_secret && <Check size={14} strokeWidth={3} />}
                  </div>
                </div>
              </div>

              {/* Zgoda 2: Aktywne uczestnictwo */}
              <div
                onClick={() => setFormData(prev => ({ ...prev, consent_discussion: !prev.consent_discussion }))}
                className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 flex items-start gap-4 cursor-pointer select-none ${
                  formData.consent_discussion
                    ? isUzaleznienia
                      ? 'bg-gradient-to-r from-teal-50/90 via-emerald-50/40 to-teal-50/70 border-teal-300 ring-2 ring-teal-200/70 shadow-md shadow-teal-100/50'
                      : 'bg-gradient-to-r from-indigo-50/90 via-purple-50/40 to-indigo-50/70 border-indigo-300 ring-2 ring-indigo-200/70 shadow-md shadow-indigo-100/50'
                    : 'bg-white hover:bg-slate-50/80 border-slate-200/90 hover:border-slate-300 shadow-2xs'
                }`}
              >
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                  formData.consent_discussion
                    ? isUzaleznienia
                      ? 'bg-gradient-to-tr from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-500/30'
                      : 'bg-gradient-to-tr from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/30'
                    : 'bg-slate-100 text-slate-500 border border-slate-200/80'
                }`}>
                  <MessageSquare size={24} strokeWidth={2.2} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-slate-900 text-sm tracking-tight mb-1">
                    Aktywne Uczestnictwo i Zaangażowanie
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Deklaruję gotowość do regularnego i aktywnego udziału w spotkaniach, dyskusjach merytorycznych, badaniach naukowych lub pracach organizacyjnych prowadzonych przez Koło w roku akademickim 2026/2027.
                  </p>
                </div>
                <div className="pt-1 shrink-0">
                  <div className={`w-6 h-6 rounded-xl flex items-center justify-center transition-all ${
                    formData.consent_discussion
                      ? isUzaleznienia
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'bg-indigo-600 text-white shadow-xs'
                      : isUzaleznienia
                        ? 'border-2 border-slate-300 bg-white hover:border-teal-400'
                        : 'border-2 border-slate-300 bg-white hover:border-indigo-400'
                  }`}>
                    {formData.consent_discussion && <Check size={14} strokeWidth={3} />}
                  </div>
                </div>
              </div>

              {/* Zgoda 3: Zakaz nagrywania */}
              <div
                onClick={() => setFormData(prev => ({ ...prev, consent_no_recording: !prev.consent_no_recording }))}
                className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 flex items-start gap-4 cursor-pointer select-none ${
                  formData.consent_no_recording
                    ? isUzaleznienia
                      ? 'bg-gradient-to-r from-teal-50/90 via-emerald-50/40 to-teal-50/70 border-teal-300 ring-2 ring-teal-200/70 shadow-md shadow-teal-100/50'
                      : 'bg-gradient-to-r from-indigo-50/90 via-purple-50/40 to-indigo-50/70 border-indigo-300 ring-2 ring-indigo-200/70 shadow-md shadow-indigo-100/50'
                    : 'bg-white hover:bg-slate-50/80 border-slate-200/90 hover:border-slate-300 shadow-2xs'
                }`}
              >
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                  formData.consent_no_recording
                    ? isUzaleznienia
                      ? 'bg-gradient-to-tr from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-500/30'
                      : 'bg-gradient-to-tr from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/30'
                    : 'bg-slate-100 text-slate-500 border border-slate-200/80'
                }`}>
                  <VideoOff size={24} strokeWidth={2.2} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-slate-900 text-sm tracking-tight mb-1">
                    Bezwzględny Zakaz Rejestracji Dźwięku i Obrazu
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Oświadczam, że nie będę rejestrować (audio/video), fotografować ani rozpowszechniać materiałów, prezentacji ani wypowiedzi uczestników i prelegentów ze spotkań Koła bez wyraźnej, pisemnej zgody Zarządu i autorów.
                  </p>
                </div>
                <div className="pt-1 shrink-0">
                  <div className={`w-6 h-6 rounded-xl flex items-center justify-center transition-all ${
                    formData.consent_no_recording
                      ? isUzaleznienia
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'bg-indigo-600 text-white shadow-xs'
                      : isUzaleznienia
                        ? 'border-2 border-slate-300 bg-white hover:border-teal-400'
                        : 'border-2 border-slate-300 bg-white hover:border-indigo-400'
                  }`}>
                    {formData.consent_no_recording && <Check size={14} strokeWidth={3} />}
                  </div>
                </div>
              </div>

              {/* Zgoda 4: Przetwarzanie danych i regulamin */}
              <div
                onClick={() => setFormData(prev => ({ ...prev, consent_materials: !prev.consent_materials }))}
                className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 flex items-start gap-4 cursor-pointer select-none ${
                  formData.consent_materials
                    ? isUzaleznienia
                      ? 'bg-gradient-to-r from-teal-50/90 via-emerald-50/40 to-teal-50/70 border-teal-300 ring-2 ring-teal-200/70 shadow-md shadow-teal-100/50'
                      : 'bg-gradient-to-r from-indigo-50/90 via-purple-50/40 to-indigo-50/70 border-indigo-300 ring-2 ring-indigo-200/70 shadow-md shadow-indigo-100/50'
                    : 'bg-white hover:bg-slate-50/80 border-slate-200/90 hover:border-slate-300 shadow-2xs'
                }`}
              >
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                  formData.consent_materials
                    ? isUzaleznienia
                      ? 'bg-gradient-to-tr from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-500/30'
                      : 'bg-gradient-to-tr from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/30'
                    : 'bg-slate-100 text-slate-500 border border-slate-200/80'
                }`}>
                  <FileCheck size={24} strokeWidth={2.2} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-slate-900 text-sm tracking-tight mb-1">
                    Zgoda na Przetwarzanie Danych i Regulamin Koła
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Wyrażam zgodę na przetwarzanie moich danych osobowych (imię, nazwisko, nr indeksu, e-mail) w celach ewidencji członkowskiej, komunikacji organizacyjnej oraz sprawozdawczości {orgGenitive}, zgodnie z regulaminem Koła i RODO.
                  </p>
                </div>
                <div className="pt-1 shrink-0">
                  <div className={`w-6 h-6 rounded-xl flex items-center justify-center transition-all ${
                    formData.consent_materials
                      ? isUzaleznienia
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'bg-indigo-600 text-white shadow-xs'
                      : isUzaleznienia
                        ? 'border-2 border-slate-300 bg-white hover:border-teal-400'
                        : 'border-2 border-slate-300 bg-white hover:border-indigo-400'
                  }`}>
                    {formData.consent_materials && <Check size={14} strokeWidth={3} />}
                  </div>
                </div>
              </div>
            </div>

            {/* Przycisk wysyłki (Ekskluzywny styl Premium) */}
            <div className="pt-4 sm:pt-6">
              <button
                type="submit"
                disabled={status.loading || (touched.index_number && Boolean(indexError)) || (touched.email && Boolean(emailError))}
                className={`w-full py-4 px-8 text-white font-bold rounded-2xl transition-all flex items-center justify-center gap-2.5 text-base tracking-wide cursor-pointer active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed ${themeClasses.submitBtn}`}
              >
                {status.loading ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    <span>Weryfikacja i rejestracja deklaracji...</span>
                  </>
                ) : (
                  <>
                    <Send size={20} strokeWidth={2.2} />
                    <span>Złóż Oficjalną Deklarację Członkowską</span>
                  </>
                )}
              </button>
              <p className="text-xs text-center text-slate-400 mt-3 leading-relaxed">
                Wysłane zgłoszenie zostanie zweryfikowane przez {orgBoardName}. Status rozpatrzenia otrzymasz drogą mailową.
              </p>
            </div>

          </form>
        )}



        {/* Modal: Obsługa powrotu po rezygnacji / archiwum (Soft Check) */}
        {archivalModal.isOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-indigo-100 p-6 sm:p-7 relative text-left animate-in zoom-in-95 duration-200">
              
              <button
                type="button"
                onClick={() => setArchivalModal({ isOpen: false, matchedRecord: null })}
                className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-lg cursor-pointer"
                aria-label="Zamknij"
              >
                <X size={18} />
              </button>

              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mb-4 shadow-xs">
                <RotateCcw size={22} strokeWidth={2.2} />
              </div>

              <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                Wykryto archiwalne konto
              </h3>

              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Wykryliśmy Twoje archiwalne konto w systemie (status:{' '}
                <span className="font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                  {archivalModal.matchedRecord?.status || 'Rezygnacja / Archiwum'}
                </span>
                ).
              </p>

              <p className="text-xs font-semibold text-slate-800 mt-3 leading-relaxed">
                Wykryliśmy Twoje archiwalne konto w systemie. Czy chcesz wysłać nową deklarację i ubiegać się o ponowne przyjęcie do Koła?
              </p>

              <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-[11px] text-slate-600 space-y-1">
                <div>
                  <span className="text-slate-400 font-medium">Kandydat:</span>{' '}
                  <strong className="text-slate-800">{formData.full_name}</strong>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Nr indeksu:</span>{' '}
                  <strong className="text-slate-800 font-mono">{formData.index_number}</strong>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Adres e-mail:</span>{' '}
                  <strong className="text-slate-800">{formData.email}</strong>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setArchivalModal({ isOpen: false, matchedRecord: null })}
                  disabled={status.loading}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold cursor-pointer transition-colors"
                >
                  Anuluj
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReactivation}
                  disabled={status.loading}
                  className={`px-5 py-2.5 rounded-xl text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    isUzaleznienia
                      ? 'bg-teal-600 hover:bg-teal-700 shadow-md shadow-teal-200'
                      : 'bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-200'
                  }`}
                >
                  {status.loading ? (
                    <>
                      <Loader2 size={14} className="animate-spin text-white" />
                      <span>Wysyłanie...</span>
                    </>
                  ) : (
                    <>
                      <Send size={14} strokeWidth={2.2} />
                      <span>Tak, wyślij deklarację</span>
                    </>
                  )}
                </button>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
}
