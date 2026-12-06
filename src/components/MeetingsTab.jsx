import React, { useState, useMemo, useEffect, useRef, useTransition, useCallback } from 'react';
import { showToast } from '../utils/toast';
import {
  CalendarDays,
  ClipboardList,
  Play,
  CheckCircle2,
  Circle,
  RefreshCw,
  Calendar,
  MapPin,
  Sparkles,
  Clock,
  User,
  Tag,
  Timer,
  Sliders,
  Download,
  AlertTriangle,
  FileSpreadsheet,
  Check,
  X,
  RotateCcw,
  FileText,
  Printer,
  Plus,
  Minus,
  Save,
  FolderPlus,
  Edit3,
  Trash2,
  Undo2,
  Loader2,
  Search,
  Users,
  Maximize2,
  ArrowRight,
  ArrowLeft,
  UserPlus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { MEETING_TYPES, getMeetingType, isMeetingEligibleForDenominator, getMeetingStatusInfo } from '../utils/meetingTypes';
import {
  parseAttendanceLine,
  parseDurationToMinutes,
  fetchMeetingAttendanceFromSupabase,
  saveMeetingAttendanceToSupabase,
  deleteMeetingAttendanceFromSupabase
} from '../services/googleSheets';
import { isFacultySupervisor, isMonikaLyniewska, FACULTY_SUPERVISORS, PARTICIPANT_ROLES, detectParticipantRole, isFormerMemberRecord } from '../utils/specialRoles';
import { matchMemberExact, matchSupervisorExact, resolveParticipantFromSavedIndex, parseAttendanceInput, parseAliasesList } from '../utils/meetingParser';
import { useAuth } from '../context/AuthContext';
import { useOrg } from '../context/OrgContext';
import { useSettings } from '../context/SettingsContext';
import { calculateEventDays, calculateEventPointsBreakdown } from '../utils/pointsCalculator';
import { getMeetingAttendanceStorageKeys } from '../utils/storage';
import { WSKZ_ORGANIZATIONS, getWskzOrgById } from '../config/wskzRegistry';
import {
  saveMeetingMetadataToSupabase,
  fetchMeetingMetadata,
  getNormalizedMeetingKey,
} from '../services/meetingMetadataService';
import { ACADEMIC_YEARS, getAcademicYearKey, getAcademicYearOptions } from '../utils/academicYear';
import { getAcademicYearFromDate, formatMeetingCode } from '../utils/helpers';
import AttendanceModal from './AttendanceModal';
import Modal from './ui/Modal';
import CalendarSelector, { DEFAULT_CALENDAR_SUB_ID } from './CalendarSelector';
import { createPortal } from 'react-dom';
import { OfficialMeetingMinutesTemplate, formatPolishAttendeeCount } from './DocumentTemplates';
import { OfficialWskzDocumentSheet } from './OfficialWskzDocumentA4';
import {
  getMeetingProtocol,
  saveMeetingProtocol,
  addDocumentToRegistry,
  getMeetingsTrash,
  addMeetingToTrash,
  restoreMeetingFromTrash,
  permanentlyDeleteMeetingFromTrash,
  getIgnoredMeetings,
  addIgnoredMeeting,
  removeIgnoredMeeting,
  getCustomMeetings,
  saveCustomMeeting,
  deleteCustomMeeting,
  getMeetingOverrides,
  saveMeetingOverride,
} from '../utils/storage';
import {
  saveCustomMeetingToSupabase,
  fetchCustomMeetingsFromSupabase,
  deleteCustomMeetingFromSupabase,
} from '../services/customMeetingsService';

const normalizeDiacritics = (str) => {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .toLowerCase()
    .trim();
};

// ── Vector Outline Icons for Meeting Status & Format Categories ──────────────
function MeetingTypeVectorIcon({ typeId, size = 16 }) {
  switch (typeId) {
    case 'mandatory':
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" className="text-emerald-500 shrink-0" aria-hidden="true">
          <circle cx="10" cy="10" r="6.5" stroke="currentColor" strokeWidth="3.5" />
        </svg>
      );
    case 'optional':
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" className="text-amber-500 shrink-0" aria-hidden="true">
          <circle cx="10" cy="10" r="6.5" stroke="currentColor" strokeWidth="3.5" />
        </svg>
      );
    case 'trigger_warning':
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" className="text-rose-500 shrink-0" aria-hidden="true">
          <circle cx="10" cy="10" r="6.5" stroke="currentColor" strokeWidth="3.5" />
        </svg>
      );
    case 'internal':
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" className="text-indigo-500 shrink-0" aria-hidden="true">
          <circle cx="10" cy="10" r="6.5" stroke="currentColor" strokeWidth="3.5" />
        </svg>
      );
    case 'project':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-600 shrink-0" aria-hidden="true">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      );
    case 'conference_passive':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-purple-600 shrink-0" aria-hidden="true">
          <path d="M2 3h20" />
          <path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3" />
          <path d="m7 21 5-5 5 5" />
        </svg>
      );
    case 'workshop_external':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-violet-600 shrink-0" aria-hidden="true">
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" className="text-emerald-500 shrink-0" aria-hidden="true">
          <circle cx="10" cy="10" r="6.5" stroke="currentColor" strokeWidth="3.5" />
        </svg>
      );
  }
}

// Helper to format date cleanly as DD.MM.YYYY, HH:MM for meeting cards
export function formatMeetingCardDate(rawDate, rawTime, formattedDate) {
  if (formattedDate && typeof formattedDate === 'string') {
    return formattedDate.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3.$2.$1');
  }
  const dateStr = String(rawDate || '');
  if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    const [y, m, d] = dateStr.split('T')[0].split('-');
    const time = rawTime ? `, ${rawTime}` : '';
    return `${d}.${m}.${y}${time}`;
  }
  return dateStr;
}

// ── Memoized Single Meeting Card Component for Zero Re-render Overhead ────────
const MeetingListItem = React.memo(function MeetingListItem({
  meeting: m,
  isSelected,
  isUpcoming,
  typeConfig,
  count,
  academicYear,
  onSelect,
  onEdit,
}) {
  const statusInfo = getMeetingStatusInfo(m, count);
  const isCardUpcoming = statusInfo.isUpcoming && !statusInfo.isCompleted;

  const dateAcad = m.date ? getAcademicYearFromDate(m.date) : null;
  const rawYear = String(m.academicYearShort || (dateAcad ? dateAcad.short : (m.academicYear || academicYear || '26/27')));
  const cleanYear = rawYear.replace(/[\[\]]/g, '').replace(/20(\d\d)/g, '$1').trim();
  const cleanCodeOnly = formatMeetingCode(m);
  const displayCodeBadge = cleanYear ? `${cleanYear} • ${cleanCodeOnly}` : cleanCodeOnly;
  const isNewlyCreated = Boolean(m.isNewlyCreated);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(m)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(m);
        }
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (onEdit) onEdit(m);
      }}
      title="Kliknij, aby otworzyć spotkanie i obecności. Dwuklik: edycja danych."
      className={`group w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col gap-1.5 select-none ${
        isNewlyCreated
          ? 'border-purple-400 bg-purple-50/90 shadow-md ring-2 ring-purple-300'
          : isSelected
          ? 'border-indigo-500 bg-indigo-50/90 shadow-2xs ring-2 ring-indigo-200'
          : isCardUpcoming
          ? 'border-emerald-200/80 bg-emerald-50/30 hover:border-emerald-300 hover:bg-emerald-50/60'
          : 'border-slate-200/80 bg-white hover:border-indigo-300 hover:bg-slate-50'
      }`}
    >
      {isNewlyCreated && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            onSelect(m, true);
          }}
          className="w-full bg-gradient-to-r from-purple-600 via-indigo-600 to-indigo-700 hover:from-purple-700 hover:to-indigo-800 text-white text-[10px] font-bold py-1 px-2.5 rounded-md flex items-center justify-between shadow-2xs cursor-pointer transition-all active:scale-[0.99]"
        >
          <span className="flex items-center gap-1.5 truncate">
            <Sparkles size={11} className="text-amber-300 shrink-0 animate-pulse" />
            <span className="tracking-tight">Właśnie dodane – uzupełnij obecności</span>
          </span>
          <span className="flex items-center gap-1 text-[9px] bg-white/20 hover:bg-white/30 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider shrink-0 ml-1">
            <span>Uzupełnij</span>
            <ArrowRight size={10} className="stroke-[2.5]" />
          </span>
        </div>
      )}
      {/* Top Row: Code Pill + Date */}
      <div className="flex items-center justify-between gap-1 w-full">
        <div className="flex items-center gap-1 min-w-0">
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tracking-tight shrink-0 border ${
            isSelected
              ? 'bg-indigo-600 text-white border-indigo-600'
              : isCardUpcoming
              ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
              : 'bg-slate-100 text-slate-700 border-slate-200 group-hover:bg-indigo-100 group-hover:text-indigo-800'
          }`}>
            {displayCodeBadge}
          </span>
          {typeConfig && (
            <span className="shrink-0 inline-flex items-center" title={typeConfig.label}>
              <MeetingTypeVectorIcon typeId={typeConfig.id} size={13} />
            </span>
          )}
        </div>
        <span className="text-[10px] font-mono text-slate-500 font-medium shrink-0 ml-auto whitespace-nowrap pl-1">
          {formatMeetingCardDate(m.date || m.startDate || m.start_dt, m.time, m.formattedDate)}
        </span>
      </div>

      {/* Middle Row: Title (compact text-xs, truncate) */}
      <div className="space-y-0.5">
        <p className={`text-xs font-semibold leading-tight line-clamp-2 ${
          isSelected ? 'text-indigo-950 font-bold' : 'text-slate-800'
        }`} title={m.title}>
          {m.title}
        </p>
        {(m.isSharedEvent || (m.leadOrgId && m.leadOrgId !== currentOrg?.id)) && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9.5px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80 leading-tight">
            (Wydarzenie współdzielone • organizator: {m.leadOrgName || 'Koło Wiodące'})
          </span>
        )}
      </div>

      {/* Bottom Row: Status pill */}
      <div className="flex items-center justify-between text-[10px] pt-0.5 border-t border-slate-100/70">
        {statusInfo.isCompleted ? (
          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
            <Check size={10} className="text-emerald-600" />
            <span>{statusInfo.count > 0 ? `✓ ${statusInfo.count} obecnych` : '✓ Zakończone'}</span>
          </span>
        ) : statusInfo.isUpcoming ? (
          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
            <Sparkles size={10} className="text-emerald-500" />
            <span>Zaplanowane</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-slate-400 font-medium">
            <Clock size={10} />
            <span>{statusInfo.count > 0 ? `${statusInfo.count} obecnych` : 'Brak obecności'}</span>
          </span>
        )}

        {m.who && (
          <span className="text-slate-400 truncate max-w-[85px] text-[10px]" title={m.who}>
            {m.who}
          </span>
        )}
      </div>
    </div>
  );
});

export default function MeetingsTab({
  meetings = [],
  members = [],
  onMarkAttendance,
  subcalendars = [],
  selectedSubcalendar,
  onSubcalendarChange,
  onRefreshMeetings,
  loadingMeetings,
  academicYear,
  onAcademicYearChange,
  customStartDate,
  customEndDate,
  onCustomDateChange,
  onMeetingsMetaChange,
  lastSync,
}) {
  const { currentOrg, getStorageKey } = useOrg();
  const { user, isViewer } = useAuth();
  const { weights } = useSettings() || {};
  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [activeMeetingId, setActiveMeetingId] = useState(null);
  const [isPending, startTransition] = useTransition();

  const [rawList, setRawList]   = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const fileInputRef = useRef(null);
  const mobileCsvInputRef = useRef(null);
  const mobileSearchInputRef = useRef(null);
  const [results, setResults]   = useState(null);
  const [parsedParticipants, setParsedParticipants] = useState([]);
  const [attendeeSearchQuery, setAttendeeSearchQuery] = useState('');
  const [manualOverrides, setManualOverrides] = useState({});
  const [fetchingSheet, setFetchingSheet] = useState(false);
  const [sheetFeedback, setSheetFeedback] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMobileAttendanceModalOpen, setIsMobileAttendanceModalOpen] = useState(false);
  const [mobileActiveView, setMobileActiveView] = useState('list');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isSavingAttendance, setIsSavingAttendance] = useState(false);
  // Counter that increments on every localStorage attendance mutation to force sidebar card re-renders
  const [localStorageVersion, setLocalStorageVersion] = useState(0);
  const [isClearingAttendance, setIsClearingAttendance] = useState(false);
  const [showClearConfirmModal, setShowClearConfirmModal] = useState(false);

  // ── Meeting Metadata (Frekwencja z gośćmi + Współorganizacja) ─────────────
  const [meetingMetadataMap, setMeetingMetadataMap] = useState(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = localStorage.getItem(getStorageKey('crm_meeting_metadata'));
        if (raw) return JSON.parse(raw);
      } catch {}
    }
    return {};
  });

  useEffect(() => {
    let isCancelled = false;
    const orgId = currentOrg?.id || 'skn_seksuologii';
    fetchMeetingMetadata(orgId).then(map => {
      if (!isCancelled && map && typeof map === 'object') {
        setMeetingMetadataMap(map);
      }
    });
    return () => { isCancelled = true; };
  }, [currentOrg?.id, lastSync]);

  const availableCoOrganizers = useMemo(() => {
    const curId = currentOrg?.id || 'skn_seksuologii';
    return WSKZ_ORGANIZATIONS.filter(org => org.orgId !== curId);
  }, [currentOrg?.id]);

  // ── Resizable Sidebar state (12.5% to 25% of window width, default: 18vw) ──
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('crm_sidebar_width');
      if (saved) return saved;
    }
    return '18vw'; // domyślna wartość startowa
  });
  const [isResizing, setIsResizing] = useState(false);
  const sidebarContainerRef = useRef(null);
  const selectedMeetingRef = useRef(selectedMeeting);
  useEffect(() => {
    selectedMeetingRef.current = selectedMeeting;
  }, [selectedMeeting]);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing) return;
      const screenWidth = window.innerWidth;
      const containerLeft = sidebarContainerRef.current ? sidebarContainerRef.current.getBoundingClientRect().left : 0;
      const newWidthPx = containerLeft > 0 ? (e.clientX - containerLeft) : e.clientX;

      const minAllowed = screenWidth * 0.125; // 1/8 (12.5%)
      const maxAllowed = screenWidth * 0.25;  // 1/4 (25%)

      if (newWidthPx >= minAllowed && newWidthPx <= maxAllowed) {
        setSidebarWidth(`${newWidthPx}px`);
      } else if (newWidthPx < minAllowed) {
        setSidebarWidth(`${minAllowed}px`);
      } else if (newWidthPx > maxAllowed) {
        setSidebarWidth(`${maxAllowed}px`);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setSidebarWidth(currentWidth => {
        try { localStorage.setItem('crm_sidebar_width', currentWidth); } catch {}
        return currentWidth;
      });
    };

    if (isResizing) {
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing]);

  // Protocol / Meeting Minutes state
  const [isProtocolModalOpen, setIsProtocolModalOpen] = useState(false);
  const [isPrintingProtocol, setIsPrintingProtocol] = useState(false);
  const [protocolSaveStatus, setProtocolSaveStatus] = useState(null);
  const [protocolForm, setProtocolForm] = useState({
    protocolNumber: '',
    date: '',
    time: '18:00 - 19:30',
    location: 'Google Meet / MS Teams',
    title: '',
    speaker: '',
    attendeesCount: 0,
    recorder: 'Zarząd Koła Naukowego',
    agenda: '',
    content: '',
    conclusions: '',
    includeAttendeesList: true,
    attendees: [],
  });

  // Attendance threshold in minutes (default: 15 minutes)
  const [minDurationThreshold, setMinDurationThreshold] = useState(() => {
    try {
      const saved = localStorage.getItem(getStorageKey('crm_meeting_min_duration'));
      if (saved) return parseInt(saved, 10) || 15;
    } catch {}
    return 15;
  });

  const handleThresholdChange = (newThreshold) => {
    const val = Math.max(1, parseInt(newThreshold, 10) || 1);
    setMinDurationThreshold(val);
    try {
      localStorage.setItem(getStorageKey('crm_meeting_min_duration'), String(val));
    } catch {}

    // Re-evaluate participants if already processed
    if (parsedParticipants.length > 0) {
      recalculateAttendance(parsedParticipants, manualOverrides, val);
    }
  };

  // Persistent custom meeting categories (localStorage)
  const [customTypes, setCustomTypes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(getStorageKey('crm_meeting_types')) || '{}');
    } catch {
      return {};
    }
  });

  // ── Soft Delete (Trash) and Custom Meetings & Overrides state ──────────────
  const [viewMode, setViewMode] = useState('active'); // 'active' | 'trash'
  const [isEditingCode, setIsEditingCode] = useState(false);
  const [editedCodeValue, setEditedCodeValue] = useState('');
  const [meetingToTrash, setMeetingToTrash] = useState(null);
  const [meetingToPermanentDelete, setMeetingToPermanentDelete] = useState(null);
  const [meetingToEdit, setMeetingToEdit] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSavingNewMeeting, setIsSavingNewMeeting] = useState(false);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [newMeetingForm, setNewMeetingForm] = useState({
    code: '',
    title: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    eventMode: 'stacjonarnie',
    date: new Date().toISOString().slice(0, 10),
    time: '18:00 - 19:30',
    speaker: '',
    defaultType: 'mandatory',
    totalParticipants: '',
    coOrganizers: [],
  });

  const computedNewMeetingDays = useMemo(() => {
    const startStr = newMeetingForm.startDate || newMeetingForm.date;
    const endStr = newMeetingForm.endDate;
    if (!startStr || !endStr || endStr <= startStr) return 1;
    const start = new Date(startStr);
    const end = new Date(endStr);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return 1;
    const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(1, diffDays + 1);
  }, [newMeetingForm.startDate, newMeetingForm.date, newMeetingForm.endDate]);

  // Storage data for Trash, Custom Meetings and Overrides
  const [trashList, setTrashList] = useState(() => {
    return getMeetingsTrash(currentOrg?.id || 'default');
  });

  const [customMeetings, setCustomMeetings] = useState(() => {
    return getCustomMeetings(currentOrg?.id || 'default');
  });

  const [meetingOverrides, setMeetingOverrides] = useState(() => {
    return getMeetingOverrides(currentOrg?.id || 'default');
  });

  useEffect(() => {
    let isCancelled = false;
    const orgId = currentOrg?.id || 'default';
    setTrashList(getMeetingsTrash(orgId));
    setMeetingOverrides(getMeetingOverrides(orgId));

    fetchCustomMeetingsFromSupabase(orgId)
      .then((cms) => {
        if (!isCancelled && Array.isArray(cms)) {
          setCustomMeetings(prev => {
            const newlyCreatedIds = new Set(
              (Array.isArray(prev) ? prev : [])
                .filter(item => item?.isNewlyCreated && (!item.organization_id || item.organization_id === orgId))
                .map(item => item.id)
            );
            return cms.map(cm => newlyCreatedIds.has(cm.id) ? { ...cm, isNewlyCreated: true } : cm);
          });
        }
      })
      .catch((err) => {
        console.warn('[MeetingsTab] fetchCustomMeetingsFromSupabase warning:', err);
      });

    return () => { isCancelled = true; };
  }, [currentOrg?.id, lastSync]);

  // Compute all effective meetings combining props + custom meetings + overrides with strict subcalendar isolation
  const allEffectiveMeetings = useMemo(() => {
    const orgId = (currentOrg?.id === 'skn-template' ? 'skn_seksuologii' : currentOrg?.id) || 'skn_seksuologii';
    const wskzOrg = getWskzOrgById(orgId);
    const canonicalSubId = wskzOrg?.subcalendarId ? String(wskzOrg.subcalendarId) : String(currentOrg?.subcalendarId || DEFAULT_CALENDAR_SUB_ID);

    // Ścisła izolacja: odrzuć zdarzenia Teamup z innych podkalendarzy (ale zachowaj wydarzenia współorganizowane z innych kół)
    const effectiveSubId = String(selectedSubcalendar || canonicalSubId || '').trim();
    const strictlyFilteredProps = (meetings || []).filter(m => {
      if (m.isSharedEvent) return true;
      const pSub = m.subcalendar_id ? String(m.subcalendar_id) : '';
      const allSubs = Array.isArray(m.subcalendar_ids) && m.subcalendar_ids.length > 0
        ? m.subcalendar_ids.map(String)
        : (pSub ? [pSub] : []);
      if (allSubs.length > 0 && effectiveSubId && !allSubs.includes(effectiveSubId)) {
        return false;
      }
      return true;
    });

    const combined = [...strictlyFilteredProps];

    customMeetings.forEach(cm => {
      const cOrg = cm.organization_id ? String(cm.organization_id).trim().toLowerCase() : '';
      if (cOrg && cOrg !== orgId && cOrg !== currentOrg?.id) return;
      const idx = combined.findIndex(m => m.id === cm.id || (m.code && cm.code && m.code === cm.code));
      if (idx >= 0) {
        const base = combined[idx];
        const {
          attendees: _cmAttendees,
          participantRecords: _cmParticipants,
          attendanceCount: _cmAttCount,
          attendeesCount: _cmAttendeesCount,
          listaObecnosci: _cmLista,
          status: _cmStatus,
          ...cmMetaOnly
        } = cm;
        combined[idx] = {
          ...base,
          ...cmMetaOnly,
          totalParticipants: Math.max(
            Number(base.totalParticipants || 0),
            Number(cm.totalParticipants || 0),
            Number(base.attendanceCount || 0)
          ),
        };
      } else {
        combined.push(cm);
      }
    });

    return combined.map(m => {
      const mId = m.id || m.code;
      const ov = (m.id && meetingOverrides[m.id]) || (m.code && meetingOverrides[m.code]) || meetingOverrides[mId];
      if (ov) {
        return {
          ...m,
          ...ov,
          code: ov.code || m.code,
        };
      }
      return m;
    });
  }, [meetings, customMeetings, meetingOverrides, currentOrg?.id, currentOrg?.subcalendarId, selectedSubcalendar]);

  const trashKeySet = useMemo(() => {
    const s = new Set();
    const orgId = currentOrg?.id || 'default';
    const ignored = getIgnoredMeetings(orgId);
    ignored.forEach(id => {
      const clean = String(id || '').trim();
      if (clean) {
        s.add(clean);
        s.add(clean.replace(/[\[\]]/g, ''));
      }
    });
    trashList.forEach(t => {
      if (t.id) s.add(String(t.id).trim());
      if (t.code) {
        const cleanCode = String(t.code).trim();
        s.add(cleanCode);
        s.add(cleanCode.replace(/[\[\]]/g, ''));
      }
    });
    return s;
  }, [trashList, currentOrg?.id]);

  // Zakres dat dla wybranego roku akademickiego
  const selectedYearRange = useMemo(() => {
    const key = getAcademicYearKey(academicYear);
    if (key === 'custom') {
      return {
        startDate: customStartDate || '2026-10-01',
        endDate: customEndDate || '2027-09-30'
      };
    }
    if (ACADEMIC_YEARS[key]) {
      return {
        startDate: ACADEMIC_YEARS[key].startDate,
        endDate: ACADEMIC_YEARS[key].endDate
      };
    }
    return {
      startDate: ACADEMIC_YEARS["2026/2027"].startDate,
      endDate: ACADEMIC_YEARS["2026/2027"].endDate
    };
  }, [academicYear, customStartDate, customEndDate]);

  const activeMeetings = useMemo(() => {
    const filtered = allEffectiveMeetings.filter(m => {
      const mId = m.id ? String(m.id).trim() : '';
      const mCode = m.code ? String(m.code).trim() : '';
      const cleanCode = mCode ? mCode.replace(/[\[\]]/g, '') : '';

      const idMatch = mId && trashKeySet.has(mId);
      const codeMatch = (mCode && trashKeySet.has(mCode)) || (cleanCode && trashKeySet.has(cleanCode));
      // Filtrowanie wykluczające z Kosza
      if (idMatch || codeMatch) return false;

      // Ścisłe filtrowanie po dacie wybranego roku akademickiego
      const meetingDate = m.start_dt || m.date || m.dataSpotkania || m.data;
      if (meetingDate && selectedYearRange.startDate && selectedYearRange.endDate) {
        const dStr = String(meetingDate).split('T')[0];
        if (dStr < selectedYearRange.startDate || dStr > selectedYearRange.endDate) {
          return false;
        }
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      // 1. Jeśli jedno ze spotkań jest świeżo dodane w tej sesji, zachowaj je na samej górze
      if (a.isNewlyCreated && !b.isNewlyCreated) return -1;
      if (!a.isNewlyCreated && b.isNewlyCreated) return 1;

      // 2. Standardowe sortowanie chronologiczne po dacie (rosnąco)
      const parseDate = (item) => {
        const raw = item.date || item.dataSpotkania || (item.start_dt ? String(item.start_dt).split('T')[0] : '');
        if (!raw) return 0;
        const ts = new Date(raw).getTime();
        return isNaN(ts) ? 0 : ts;
      };

      const dateA = parseDate(a);
      const dateB = parseDate(b);

      if (dateA !== dateB) {
        if (!dateA) return 1;
        if (!dateB) return -1;
        return dateA - dateB;
      }

      // 3. W przypadku identycznej daty, sortuj po kodzie numerycznym (M01, M02...)
      const codeA = String(a.code || a.id || '').replace(/\D/g, '');
      const codeB = String(b.code || b.id || '').replace(/\D/g, '');
      if (codeA && codeB && Number(codeA) !== Number(codeB)) {
        return Number(codeA) - Number(codeB);
      }
      return String(a.code || a.id || '').localeCompare(String(b.code || b.id || ''));
    });
  }, [allEffectiveMeetings, trashKeySet, selectedYearRange]);

  // Keep selectedMeeting synced with latest overrides
  const currentSelectedMeeting = useMemo(() => {
    if (!selectedMeeting) return null;
    const mId = selectedMeeting.id || selectedMeeting.code;
    const ov = (selectedMeeting.id && meetingOverrides[selectedMeeting.id]) ||
               (selectedMeeting.code && meetingOverrides[selectedMeeting.code]) ||
               meetingOverrides[mId];
    if (ov) {
      return { ...selectedMeeting, ...ov, code: ov.code || selectedMeeting.code };
    }
    return selectedMeeting;
  }, [selectedMeeting, meetingOverrides]);

  const lastAppliedSyncRef = useRef(lastSync);

  useEffect(() => {
    const syncChanged = lastAppliedSyncRef.current !== lastSync;
    lastAppliedSyncRef.current = lastSync;

    if (activeMeetings.length > 0) {
      const matchedActive = selectedMeeting && activeMeetings.find(
        m => (m.id && m.id === selectedMeeting.id) || (m.code && m.code === selectedMeeting.code)
      );
      if (!matchedActive) {
        handleSelectMeeting(activeMeetings[0]);
      } else {
        const getSig = (mtg) => {
          const cnt = mtg?.attendanceCount ?? (mtg?.participantRecords?.length || mtg?.attendees?.length || 0);
          const attList = Array.isArray(mtg?.attendees) ? mtg.attendees.join('|') : '';
          const recLen = Array.isArray(mtg?.participantRecords) ? mtg.participantRecords.length : 0;
          return `${cnt}::${recLen}::${attList}`;
        };
        const prevSig = getSig(selectedMeeting);
        const nextSig = getSig(matchedActive);
        const attendanceChanged = prevSig !== nextSig;

        if (selectedMeeting !== matchedActive) {
          setSelectedMeeting(matchedActive);
        }
        // Przeładuj listę obecności WYŁĄCZNIE gdy dane obecności faktycznie się zmieniły lub wymuszono sync (i modal nie jest w trakcie edycji)
        if ((syncChanged || attendanceChanged) && !isModalOpen) {
          loadMeetingAttendance(matchedActive);
        }
      }
    } else if (selectedMeeting) {
      setSelectedMeeting(null);
      setActiveMeetingId(null);
    }
  }, [activeMeetings, selectedMeeting, lastSync, isModalOpen]);

  const handleOpenAddModal = () => {
    setMeetingToEdit(null);
    const existingCodes = allEffectiveMeetings
      .map(m => String(m.code || m.id || '').replace(/\D/g, ''))
      .filter(Boolean)
      .map(Number);
    const maxNum = existingCodes.length > 0 ? Math.max(...existingCodes) : 0;
    const nextCode = `M${String(maxNum + 1).padStart(2, '0')}`;

    setNewMeetingForm({
      code: nextCode,
      title: '',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '',
      eventMode: 'stacjonarnie',
      date: new Date().toISOString().slice(0, 10),
      time: '18:00 - 19:30',
      speaker: '',
      defaultType: 'mandatory',
      totalParticipants: '',
      coOrganizers: [],
    });
    setIsAddModalOpen(true);
  };

  // Obsługa zdarzeń z paska mobilnego (przełączanie Kosza i otwieranie dodawania spotkania)
  useEffect(() => {
    const handleToggleTrashEvent = () => {
      setViewMode(prev => (prev === 'trash' ? 'active' : 'trash'));
    };
    const handleOpenAddEvent = () => {
      handleOpenAddModal();
    };

    window.addEventListener('crm:meetings-toggle-trash', handleToggleTrashEvent);
    window.addEventListener('crm:meetings-open-add-modal', handleOpenAddEvent);

    return () => {
      window.removeEventListener('crm:meetings-toggle-trash', handleToggleTrashEvent);
      window.removeEventListener('crm:meetings-open-add-modal', handleOpenAddEvent);
    };
  }, [allEffectiveMeetings]);

  const onMeetingsMetaChangeRef = useRef(onMeetingsMetaChange);
  onMeetingsMetaChangeRef.current = onMeetingsMetaChange;

  // Synchronizacja liczników i trybu widoku z górnym paskiem mobilnym
  useEffect(() => {
    const meta = {
      trashCount: trashList.length,
      activeCount: activeMeetings.length,
      viewMode,
    };
    window.dispatchEvent(new CustomEvent('crm:meetings-meta-changed', { detail: meta }));
    onMeetingsMetaChangeRef.current?.(meta);
  }, [trashList.length, activeMeetings.length, viewMode]);

  const handleEditMeeting = useCallback((meeting) => {
    if (!meeting) return;
    const rawCode = String(meeting.code || meeting.id || '').replace(/[\[\]]/g, '');
    const cleanCodeOnly = rawCode
      .replace(/\b20\d\d\/20\d\d\b/g, '')
      .replace(/\b20\d\d\/\d\d\b/g, '')
      .replace(/\b\d\d\/\d\d\b/g, '')
      .replace(/^[\s•\-\/]+|[\s•\-\/]+$/g, '')
      .trim() || rawCode.trim();

    const startDate = meeting.startDate || meeting.date || (meeting.start_dt ? String(meeting.start_dt).split('T')[0] : new Date().toISOString().slice(0, 10));
    const endDate = meeting.endDate || (meeting.end_dt ? String(meeting.end_dt).split('T')[0] : '');
    const eventMode = meeting.eventMode || (meeting.forma === 'Online' || meeting.mode === 'online' ? 'online' : 'stacjonarnie');
    const time = meeting.time || '18:00 - 19:30';
    const speaker = meeting.speaker || meeting.who || '';
    const defaultType = meeting.type || meeting.meetingType || meeting.category || (customTypes && (meeting.id && customTypes[meeting.id] || meeting.code && customTypes[meeting.code])) || 'mandatory';

    const mKey = getNormalizedMeetingKey(meeting);
    const meta = meetingMetadataMap[mKey] || (meeting.code ? meetingMetadataMap[String(meeting.code).trim()] : null) || meeting.meetingMetadata;
    const totalParticipants = meta?.total_participants !== undefined && meta?.total_participants !== null && Number(meta?.total_participants) > 0
      ? meta.total_participants
      : (meeting.totalParticipants || meeting.attendeesCount || '');
    const coOrganizers = Array.isArray(meta?.co_organizers) && meta.co_organizers.length > 0
      ? meta.co_organizers
      : (Array.isArray(meeting.coOrganizers) ? meeting.coOrganizers : []);

    setMeetingToEdit(meeting);
    setNewMeetingForm({
      code: cleanCodeOnly,
      title: meeting.title || '',
      startDate,
      endDate,
      eventMode,
      date: startDate,
      time,
      speaker,
      defaultType,
      totalParticipants,
      coOrganizers,
    });
    setIsAddModalOpen(true);
  }, [customTypes, meetingMetadataMap]);

  const teamupSuggestionsForDate = useMemo(() => {
    if (!newMeetingForm.date) return [];
    const targetDate = String(newMeetingForm.date).trim();
    return (meetings || []).filter(m => {
      const mDate = m.date || (m.start_dt ? String(m.start_dt).split('T')[0] : '');
      return mDate === targetDate;
    });
  }, [newMeetingForm.date, meetings]);

  const handleSelectTeamupSuggestion = (m) => {
    let extractedCode = '';
    if (m.code) {
      const codeMatch = m.code.match(/M\d+/i);
      if (codeMatch) extractedCode = codeMatch[0].toUpperCase();
      else extractedCode = m.code.replace(/[\[\]]/g, '').trim();
    } else if (m.title) {
      const titleCodeMatch = m.title.match(/\[?\s*(?:M\d+|M\s*\d+)\s*\]?/i);
      if (titleCodeMatch) extractedCode = titleCodeMatch[0].replace(/[\[\]]/g, '').trim().toUpperCase();
    }

    let extractedTime = '18:00 - 19:30';
    if (m.start_dt && m.end_dt) {
      const startT = m.start_dt.split('T')[1]?.slice(0, 5) || '18:00';
      const endT = m.end_dt.split('T')[1]?.slice(0, 5) || '19:30';
      extractedTime = `${startT} - ${endT}`;
    } else if (m.time) {
      extractedTime = m.time;
    }

    setNewMeetingForm(prev => ({
      ...prev,
      code: extractedCode || prev.code,
      title: m.title || prev.title,
      time: extractedTime,
      speaker: m.who || m.speaker || prev.speaker || 'Prelegent / Zarząd Koła',
    }));
  };

  const handleSaveNewMeeting = async (e) => {
    if (e) e.preventDefault();
    if (!newMeetingForm.title?.trim()) {
      showToast('Wprowadź tytuł spotkania.');
      return;
    }

    const cleanCode = (newMeetingForm.code?.trim() || `M${allEffectiveMeetings.length + 1}`).toUpperCase().replace(/[\[\]]/g, '');
    const startDateVal = newMeetingForm.startDate || newMeetingForm.date || new Date().toISOString().slice(0, 10);
    const endDateVal = newMeetingForm.endDate || '';

    let daysCount = 1;
    if (startDateVal && endDateVal && endDateVal > startDateVal) {
      const start = new Date(startDateVal);
      const end = new Date(endDateVal);
      if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
        daysCount = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
      }
    }

    const parseToPlDate = (isoStr) => {
      if (!isoStr) return '';
      if (/^\d{4}-\d{2}-\d{2}/.test(isoStr)) {
        const [y, m, d] = isoStr.split('-');
        return `${d}.${m}.${y}`;
      }
      return isoStr;
    };

    const plStartDate = parseToPlDate(startDateVal);
    const plEndDate = parseToPlDate(endDateVal);

    const formattedDateStr = (endDateVal && endDateVal > startDateVal)
      ? `${plStartDate} — ${plEndDate} (${daysCount} dni)`
      : `${plStartDate}, ${newMeetingForm.time || '18:00 - 19:30'}`;

    const orgId = currentOrg?.id || 'default';

    setIsSavingNewMeeting(true);

    try {
      if (meetingToEdit) {
        // ── Tryb Edycji Istniejącego Spotkania ──────────────────────────────
        const targetId = meetingToEdit.id || meetingToEdit.code;
        const updatedMeeting = {
          ...meetingToEdit,
          code: cleanCode,
          title: newMeetingForm.title.trim(),
          date: startDateVal,
          startDate: startDateVal,
          endDate: endDateVal,
          daysCount: daysCount,
          eventMode: newMeetingForm.eventMode || 'stacjonarnie',
          mode: newMeetingForm.eventMode || 'stacjonarnie',
          forma: newMeetingForm.eventMode === 'online' ? 'Online' : (newMeetingForm.eventMode === 'hybrydowo' ? 'Hybrydowo' : 'Stacjonarnie'),
          time: newMeetingForm.time || '18:00 - 19:30',
          formattedDate: formattedDateStr,
          speaker: newMeetingForm.speaker?.trim() || meetingToEdit.speaker || 'Prelegent / Zarząd Koła',
          who: newMeetingForm.speaker?.trim() || meetingToEdit.who || 'Prelegent / Zarząd Koła',
          type: newMeetingForm.defaultType,
          meetingType: newMeetingForm.defaultType,
          category: newMeetingForm.defaultType,
          isUpcoming: new Date(endDateVal || startDateVal) >= new Date(),
        };

        const updatedOverrides = saveMeetingOverride(orgId, targetId, {
          code: cleanCode,
          title: updatedMeeting.title,
          date: startDateVal,
          startDate: startDateVal,
          endDate: endDateVal,
          daysCount: daysCount,
          eventMode: updatedMeeting.eventMode,
          mode: updatedMeeting.mode,
          forma: updatedMeeting.forma,
          time: updatedMeeting.time,
          formattedDate: formattedDateStr,
          speaker: updatedMeeting.speaker,
          who: updatedMeeting.who,
          type: newMeetingForm.defaultType,
          meetingType: newMeetingForm.defaultType,
          category: newMeetingForm.defaultType,
        });
        setMeetingOverrides(updatedOverrides);

        if (meetingToEdit.isCustom) {
          await saveCustomMeetingToSupabase(updatedMeeting, orgId);
          setCustomMeetings(prev => prev.map(m => (m.id === targetId || m.code === cleanCode) ? updatedMeeting : m));
        }

        if (newMeetingForm.defaultType) {
          const newCustomTypes = { ...customTypes, [targetId]: newMeetingForm.defaultType, [cleanCode]: newMeetingForm.defaultType };
          setCustomTypes(newCustomTypes);
          try {
            localStorage.setItem(getStorageKey('crm_meeting_types'), JSON.stringify(newCustomTypes));
          } catch {}
        }

        // Synchronizacja metadanych spotkania z Supabase (meeting_metadata)
        const totalParticipantsNum = Number(newMeetingForm.totalParticipants) > 0 ? Number(newMeetingForm.totalParticipants) : 0;
        const coOrganizersList = Array.isArray(newMeetingForm.coOrganizers) ? newMeetingForm.coOrganizers : [];
        const metaItem = {
          organization_id: orgId,
          meeting_key: targetId,
          title: updatedMeeting.title,
          meeting_date: startDateVal,
          meeting_type: newMeetingForm.defaultType,
          total_participants: totalParticipantsNum,
          co_organizers: coOrganizersList,
          custom_payload: { eventMode: updatedMeeting.eventMode, speaker: updatedMeeting.speaker },
        };
        saveMeetingMetadataToSupabase(metaItem);
        setMeetingMetadataMap(prev => ({
          ...prev,
          [targetId]: metaItem,
          ...(cleanCode ? { [cleanCode]: metaItem } : {}),
        }));

        setSelectedMeeting(updatedMeeting);
        setIsAddModalOpen(false);
        setMeetingToEdit(null);
        showToast('Zaktualizowano spotkanie.');
      } else {
        // ── Tryb Tworzenia Nowego Spotkania (Supabase Single Source of Truth) ──
        const newMeetingId = `custom_${Date.now()}`;
        const newMeeting = {
          id: newMeetingId,
          code: cleanCode,
          title: newMeetingForm.title.trim(),
          date: startDateVal,
          startDate: startDateVal,
          endDate: endDateVal,
          daysCount: daysCount,
          eventMode: newMeetingForm.eventMode || 'stacjonarnie',
          mode: newMeetingForm.eventMode || 'stacjonarnie',
          forma: newMeetingForm.eventMode === 'online' ? 'Online' : (newMeetingForm.eventMode === 'hybrydowo' ? 'Hybrydowo' : 'Stacjonarnie'),
          time: newMeetingForm.time || '18:00 - 19:30',
          formattedDate: formattedDateStr,
          speaker: newMeetingForm.speaker?.trim() || 'Prelegent / Zarząd Koła',
          academicYear: academicYear && academicYear !== 'custom' ? academicYear : getAcademicYearFromDate(startDateVal).full,
          academicYearShort: getAcademicYearFromDate(startDateVal).short,
          academicYearCode: `[${getAcademicYearFromDate(startDateVal).short}]`,
          type: newMeetingForm.defaultType,
          meetingType: newMeetingForm.defaultType,
          isCustom: true,
          isUpcoming: new Date(endDateVal || startDateVal) >= new Date(),
          isNewlyCreated: true, // Tymczasowe przypięcie na samej górze po dodaniu (State UX)
          attendees: [],
          participantRecords: [],
        };

        // Zapis do Supabase (SSOT) – rzuca wyjątek w razie jakiegokolwiek błędu
        const savedMeeting = await saveCustomMeetingToSupabase(newMeeting, orgId);

        setCustomMeetings(prev => [
          { ...savedMeeting, isNewlyCreated: true },
          ...prev.filter(m => m.id !== savedMeeting.id && m.code !== savedMeeting.code)
        ]);

        if (newMeetingForm.defaultType) {
          const newCustomTypes = { ...customTypes, [savedMeeting.id]: newMeetingForm.defaultType, [cleanCode]: newMeetingForm.defaultType };
          setCustomTypes(newCustomTypes);
          try {
            localStorage.setItem(getStorageKey('crm_meeting_types'), JSON.stringify(newCustomTypes));
          } catch {}
        }

        // Synchronizacja metadanych nowego spotkania z Supabase (meeting_metadata)
        const totalParticipantsNum = Number(newMeetingForm.totalParticipants) > 0 ? Number(newMeetingForm.totalParticipants) : 0;
        const coOrganizersList = Array.isArray(newMeetingForm.coOrganizers) ? newMeetingForm.coOrganizers : [];
        const newMetaItem = {
          organization_id: orgId,
          meeting_key: savedMeeting.id,
          title: savedMeeting.title,
          meeting_date: startDateVal,
          meeting_type: newMeetingForm.defaultType,
          total_participants: totalParticipantsNum,
          co_organizers: coOrganizersList,
          custom_payload: { eventMode: savedMeeting.eventMode, speaker: savedMeeting.speaker },
        };
        saveMeetingMetadataToSupabase(newMetaItem);
        setMeetingMetadataMap(prev => ({
          ...prev,
          [savedMeeting.id]: newMetaItem,
          ...(cleanCode ? { [cleanCode]: newMetaItem } : {}),
        }));

        setIsAddModalOpen(false);
        handleSelectMeeting(savedMeeting, true);
        setViewMode('active');
        if (onRefreshMeetings) {
          onRefreshMeetings();
        }
        showToast('Spotkanie zostało pomyślnie zapisane w bazie chmurowej Supabase!');
      }
    } catch (err) {
      console.error('[MeetingsTab] Błąd zapisu spotkania do Supabase:', err);
      const errCode = err?.code ? ` [${err.code}]` : '';
      showToast(`BŁĄD ZAPISU DO BAZY SUPABASE${errCode}: ${err.message || 'Nieznany błąd'}. Spotkanie NIE zostało zapisane.`, 'error');
      // Zero cichych błędów: nie zamykamy modala ani nie dodajemy do stanu
      return;
    } finally {
      setIsSavingNewMeeting(false);
    }
  };

  const handleSaveEditedCode = () => {
    if (!currentSelectedMeeting) return;
    const cleanNewCode = editedCodeValue.trim().toUpperCase().replace(/[\[\]]/g, '');
    if (!cleanNewCode) {
      setIsEditingCode(false);
      return;
    }

    const oldCode = String(currentSelectedMeeting.code || currentSelectedMeeting.id).trim().replace(/[\[\]]/g, '');
    if (cleanNewCode === oldCode) {
      setIsEditingCode(false);
      return;
    }

    const orgId = currentOrg?.id || 'default';
    const meetingKey = currentSelectedMeeting.id || currentSelectedMeeting.code;

    const updatedOverrides = saveMeetingOverride(orgId, meetingKey, {
      code: cleanNewCode,
      oldCode: oldCode,
    });
    setMeetingOverrides(updatedOverrides);

    setSelectedMeeting(prev => ({
      ...prev,
      code: cleanNewCode,
    }));

    setIsEditingCode(false);
  };

  const handleSetMeetingType = (meetingId, typeId) => {
    const m = currentSelectedMeeting || selectedMeeting;
    const targetId = meetingId || m?.id;
    const mCode = m?.code;
    const orgId = currentOrg?.id || 'default';
    const meetingKey = targetId || mCode;
    if (!meetingKey) return;

    // Automatyczna konfiguracja mianownika:
    // 'mandatory' wchodzi do mianownika (true), pozostałe (project, optional, internal itp.) nie wchodzą (false)
    const defaultCountsInFrequency = (typeId === 'mandatory');

    const updatedOverrides = saveMeetingOverride(orgId, meetingKey, {
      meetingType: typeId,
      type: typeId,
      customType: typeId,
      category: typeId,
      charakter: typeId === 'mandatory' ? 'Obowiązkowe' : typeId === 'internal' ? 'Wewnętrzne' : 'Nieobowiązkowe',
      countsInFrequency: defaultCountsInFrequency,
      includeInFrequency: defaultCountsInFrequency,
    });
    setMeetingOverrides(updatedOverrides);

    setSelectedMeeting(prev => prev ? ({
      ...prev,
      meetingType: typeId,
      type: typeId,
      customType: typeId,
      category: typeId,
      countsInFrequency: defaultCountsInFrequency,
      includeInFrequency: defaultCountsInFrequency,
    }) : null);

    const updatedCustomTypes = { ...customTypes };
    if (targetId) updatedCustomTypes[targetId] = typeId;
    if (mCode) updatedCustomTypes[mCode] = typeId;
    setCustomTypes(updatedCustomTypes);
    try {
      localStorage.setItem(getStorageKey('crm_meeting_types'), JSON.stringify(updatedCustomTypes));
      localStorage.setItem('crm_meeting_types', JSON.stringify(updatedCustomTypes));
    } catch {}

    // Natychmiastowa synchronizacja z tabelą meeting_metadata w Supabase (typ + flaga mianownika)
    handleUpdateMeetingMetadata({
      meeting_type: typeId,
      custom_payload: { includeInFrequency: defaultCountsInFrequency, countsInFrequency: defaultCountsInFrequency },
    });
  };

  const handleSelectMeetingType = (typeIdOrEvent, maybeTypeKey) => {
    if (typeof typeIdOrEvent === 'string' && !maybeTypeKey) {
      const m = currentSelectedMeeting || selectedMeeting;
      handleSetMeetingType(m?.id || m?.code, typeIdOrEvent);
    } else {
      handleSetMeetingType(typeIdOrEvent, maybeTypeKey);
    }
  };

  const handleToggleCountsInFrequency = (meetingId, include) => {
    const m = currentSelectedMeeting || selectedMeeting;
    const mId = meetingId || m?.id;
    const mCode = m?.code;
    const orgId = currentOrg?.id || 'default';
    const meetingKey = mId || mCode;
    if (!meetingKey) return;

    const updatedOverrides = saveMeetingOverride(orgId, meetingKey, {
      countsInFrequency: include,
      includeInFrequency: include,
    });
    setMeetingOverrides(updatedOverrides);
    setSelectedMeeting(prev => prev ? ({ ...prev, countsInFrequency: include, includeInFrequency: include }) : null);

    // Utrwalenie flagi mianownika w meeting_metadata (SSOT dla Zestawienia Aktywności Kół)
    handleUpdateMeetingMetadata({
      custom_payload: { includeInFrequency: include, countsInFrequency: include },
    });
  };

  const handleUpdateMeetingMetadata = async (patch) => {
    const activeOrgId = currentOrg?.id || 'skn_seksuologii';
    const meet = currentSelectedMeeting || selectedMeeting;
    if (!meet) return;
    const meetKey = getNormalizedMeetingKey(meet);
    const existing = (meetingMetadataMap && meetingMetadataMap[meetKey]) || {};
    const updated = {
      ...existing,
      ...patch,
      organization_id: activeOrgId,
      meeting_key: meetKey,
      title: meet.title || existing.title || '',
      meeting_date: meet.date || existing.meeting_date || null,
      meeting_type: patch.meeting_type || existing.meeting_type || meet.type || 'mandatory',
      custom_payload: {
        ...(existing.custom_payload && typeof existing.custom_payload === 'object' ? existing.custom_payload : {}),
        ...(patch.custom_payload && typeof patch.custom_payload === 'object' ? patch.custom_payload : {}),
      },
    };
    setMeetingMetadataMap(prev => ({ ...prev, [meetKey]: updated }));
    try {
      await saveMeetingMetadataToSupabase(updated);
      showToast('Zaktualizowano metadane spotkania', 'success');
    } catch (e) {
      console.warn('Błąd zapisu metadanych:', e);
    }
  };

  const handleConfirmMoveToTrash = () => {
    if (isViewer) { showToast('Brak uprawnień do modyfikacji danych (konto w trybie tylko do odczytu).'); return; }
    if (!meetingToTrash) return;
    const orgId = currentOrg?.id || 'default';

    const updatedTrash = addMeetingToTrash(orgId, meetingToTrash);
    setTrashList(updatedTrash);

    if (selectedMeeting && (selectedMeeting.id === meetingToTrash.id || selectedMeeting.code === meetingToTrash.code)) {
      setSelectedMeeting(null);
    }

    setMeetingToTrash(null);
  };

  const handleRestoreMeeting = (m) => {
    if (!m) return;
    const orgId = currentOrg?.id || 'default';
    const mId = m.id || m.code;

    const { updatedTrash, restoredMeeting } = restoreMeetingFromTrash(orgId, mId);
    setTrashList(updatedTrash);

    if (restoredMeeting) {
      setSelectedMeeting(restoredMeeting);
      setViewMode('active');
    }
  };

  const handleConfirmPermanentDelete = () => {
    if (isViewer) { showToast('Brak uprawnień do modyfikacji danych (konto w trybie tylko do odczytu).'); return; }
    if (!meetingToPermanentDelete) return;
    const orgId = currentOrg?.id || 'default';
    const mId = meetingToPermanentDelete.id || meetingToPermanentDelete.code;

    const updatedTrash = permanentlyDeleteMeetingFromTrash(orgId, mId);
    setTrashList(updatedTrash);

    if (meetingToPermanentDelete.isCustom) {
      deleteCustomMeetingFromSupabase(mId, orgId).catch(err => {
        console.warn('[MeetingsTab] Błąd usuwania custom meeting z Supabase:', err);
      });
      const updatedCustom = deleteCustomMeeting(orgId, mId);
      setCustomMeetings(updatedCustom);
    }

    if (selectedMeeting && (selectedMeeting.id === mId || selectedMeeting.code === mId)) {
      setSelectedMeeting(null);
    }

    setMeetingToPermanentDelete(null);
  };

  // ── Pre-indexed Member Lookup (O(1) Map/Set) for Instant Waterfall Matching ──
  const memberLookup = useMemo(() => {
    const byIndex = new Map();
    const byEmail = new Map();
    const byNormalizedName = new Map();
    const byReversedName = new Map();
    const byAlias = new Map();

    (members || []).forEach(m => {
      if (!m) return;
      const rawIdx = String(m.index || m.nrIndeksu || '').trim();
      if (rawIdx) {
        byIndex.set(rawIdx, m);
        const cleanIdx = rawIdx.replace(/\D/g, '').replace(/^0+/, '');
        if (cleanIdx) byIndex.set(cleanIdx, m);
      }

      const email = normalizeDiacritics(m.email || '').toLowerCase().trim();
      if (email) byEmail.set(email, m);

      const fullName = m.fullName || m.imieNazwisko || m.name || `${m.firstName || m.imie || ''} ${m.lastName || m.nazwisko || ''}`.trim();
      const normFull = normalizeDiacritics(fullName).toLowerCase().trim();
      if (normFull) {
        byNormalizedName.set(normFull, m);
        const tokens = normFull.split(' ').filter(Boolean);
        if (tokens.length >= 2) {
          byReversedName.set([...tokens].reverse().join(' '), m);
        }
      }

      const fn = normalizeDiacritics(m.firstName || m.imie || '').toLowerCase().trim();
      const ln = normalizeDiacritics(m.lastName || m.nazwisko || '').toLowerCase().trim();
      if (fn && ln) {
        byNormalizedName.set(`${fn} ${ln}`, m);
        byReversedName.set(`${ln} ${fn}`, m);
      }

      const memberAliases = parseAliasesList(m.aliases || m.aliasy || m.alias || m.meetAlias);
      memberAliases.forEach(alias => {
        const aNorm = normalizeDiacritics(alias).toLowerCase().trim();
        if (aNorm) {
          byAlias.set(aNorm, m);
          const aTokens = aNorm.split(' ').filter(Boolean);
          if (aTokens.length >= 2) {
            byAlias.set([...aTokens].reverse().join(' '), m);
          }
        }
      });
    });

    return { byIndex, byEmail, byNormalizedName, byReversedName, byAlias };
  }, [members]);

  const findMemberFast = useCallback((parsedRawName, extractedIndex) => {
    if (!parsedRawName && !extractedIndex) return null;

    if (extractedIndex) {
      const cleanIdx = String(extractedIndex).replace(/\D/g, '').replace(/^0+/, '');
      const match = memberLookup.byIndex.get(extractedIndex) || (cleanIdx ? memberLookup.byIndex.get(cleanIdx) : null);
      if (match) return match;
    }

    if (!parsedRawName) return null;

    const embeddedIdxMatch = parsedRawName.match(/\b\d{3,6}\b/);
    if (embeddedIdxMatch) {
      const embIdx = embeddedIdxMatch[0];
      const cleanEmb = embIdx.replace(/^0+/, '');
      const match = memberLookup.byIndex.get(embIdx) || memberLookup.byIndex.get(cleanEmb);
      if (match) return match;
    }

    const normRaw = normalizeDiacritics(parsedRawName).toLowerCase().trim();

    if (memberLookup.byNormalizedName.has(normRaw)) {
      return memberLookup.byNormalizedName.get(normRaw);
    }
    if (memberLookup.byReversedName.has(normRaw)) {
      return memberLookup.byReversedName.get(normRaw);
    }
    if (memberLookup.byAlias.has(normRaw)) {
      return memberLookup.byAlias.get(normRaw);
    }
    if (memberLookup.byEmail.has(normRaw)) {
      return memberLookup.byEmail.get(normRaw);
    }

    return matchMemberExact(parsedRawName, members);
  }, [memberLookup, members]);

  function getMeetingStorageKey(m) {
    if (!m) return '';
    return getStorageKey(`crm_attendance_${m.id || m.date || m.code}`);
  }

  function getSavedMeetingAttendance(m) {
    if (!m) return null;
    const activeOrgId = currentOrg?.id || 'skn_seksuologii';
    const keys = getMeetingAttendanceStorageKeys(activeOrgId, m);

    for (const key of keys) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            if (parsed.organization_id && parsed.organization_id !== activeOrgId) continue;
            if (parsed.meetingId && m.id && String(parsed.meetingId) !== String(m.id)) continue;
            const pDate = parsed.date || parsed.meetingDate;
            if (pDate && m.date && pDate !== m.date) continue;
            const pCode = parsed.code || parsed.meetingCode;
            if (pCode && m.code) {
              const pHas2526 = pCode.includes('25/26');
              const pHas2627 = pCode.includes('26/27');
              const mHas2526 = m.code.includes('25/26');
              const mHas2627 = m.code.includes('26/27');
              if ((pHas2526 && mHas2627) || (pHas2627 && mHas2526)) continue;
            }
            return parsed;
          }
        }
      } catch {}
    }
    return null;
  }

  // Memoized current saved attendance for active meeting (avoids repeated JSON parsing in JSX)
  const selectedMeetingSavedAttendance = useMemo(() => {
    if (!selectedMeeting) return null;
    return getSavedMeetingAttendance(selectedMeeting);
  }, [selectedMeeting, localStorageVersion, currentOrg?.id, lastSync]);

  // Memoized map of attendance counts for all sidebar items (avoids 300+ JSON.parse per render)
  const meetingsAttendanceCounts = useMemo(() => {
    const countMap = new Map();
    activeMeetings.forEach(m => {
      let count = 0;
      if (m.attendanceCount !== undefined && m.attendanceCount !== null && Number(m.attendanceCount) > 0) {
        count = Number(m.attendanceCount);
      } else if (m.attendeesCount !== undefined && m.attendeesCount !== null && Number(m.attendeesCount) > 0) {
        count = Number(m.attendeesCount);
      } else if (Array.isArray(m.participantRecords) && m.participantRecords.length > 0) {
        count = m.participantRecords.length;
      } else if (Array.isArray(m.attendees) && m.attendees.length > 0) {
        count = m.attendees.length;
      } else {
        const saved = getSavedMeetingAttendance(m);
        if (saved) {
          if (saved.confirmedCount !== undefined) count = saved.confirmedCount;
          else if (Array.isArray(saved.confirmedIndexes)) count = saved.confirmedIndexes.length;
          else if (Array.isArray(saved.attendees)) count = saved.attendees.length;
          else if (Array.isArray(saved)) count = saved.length;
        }
      }
      const key = m.id || m.code || m.date;
      const finalCount = Math.max(0, parseInt(count, 10) || 0);
      countMap.set(key, finalCount);
      if (m.id) countMap.set(String(m.id).trim(), finalCount);
      if (m.code) countMap.set(String(m.code).trim(), finalCount);
    });
    return countMap;
  }, [activeMeetings, localStorageVersion, currentOrg?.id, lastSync]);

  const processAttendanceFromLines = useCallback((lines, threshold = minDurationThreshold, targetMeeting = selectedMeetingRef.current) => {
    if (!targetMeeting) return [];

    const participants = [];
    const matched = [];
    const unmatched = [];

    lines.forEach((rawLine, idx) => {
      let parsed = null;
      try {
        parsed = parseAttendanceLine(rawLine);
      } catch (e) {
        console.warn("Błąd parsowania pojedynczej linii:", rawLine, e);
      }
      if (!parsed || !parsed.rawName) return;

      const durMinutes = (parsed.durationMinutes !== undefined && parsed.durationMinutes > 0)
        ? parsed.durationMinutes
        : parseDurationToMinutes(parsed.durationStr || parsed.duration || '60 min');
      const isEligible = durMinutes >= threshold;
      const extractedIdx = parsed.extractedIndex || '';

      const member = findMemberFast(parsed.rawName, extractedIdx);

      const role = detectParticipantRole(parsed.rawName, member);
      const isSup = isFacultySupervisor(parsed.rawName);
      const isMonika = isMonikaLyniewska(parsed.rawName) || (extractedIdx === '34327');
      const isMemberInDB = Boolean(member || isMonika);
      const isGuest = !isSup && (parsed.isExplicitGuest || role === 'guest' || !isMemberInDB || parsed.rawName.includes('[GOŚĆ]') || parsed.rawName.includes('GOSC') || parsed.rawName.toLowerCase().startsWith('gość'));
      const status = isSup ? 'supervisor' : (isGuest ? 'guest' : (isEligible ? 'approved' : 'short_time'));

      const pObj = {
        id: `p_${idx}_${idx}`,
        rawName: parsed.rawName,
        joinTime: parsed.joinTime || parsed.time || '18:00',
        durationStr: parsed.durationStr || parsed.duration || '60 min',
        durationMinutes: durMinutes,
        member: isGuest || isSup ? null : (member || (isMonika ? { fullName: 'Monika Łyniewska', index: '34327', email: '34327@student.wskz.pl' } : null)),
        role: isSup ? 'supervisor' : (isGuest ? 'guest' : role),
        isGuest: !!isGuest,
        isExternalGuest: !isSup && !isMemberInDB,
        isEligible: isGuest || isSup || isEligible,
        manualApproved: isSup || isGuest || isMonika || (isEligible && !!member),
        hasManualOverride: false,
        status,
      };

      participants.push(pObj);
      if (isSup) {
        // Supervisor
      } else if (isGuest) {
        // Guest
      } else if (member) {
        if (isEligible) matched.push(member);
      } else {
        unmatched.push(parsed.rawName);
      }
    });

    // Deduplicate: keep only first occurrence per index or normalized name
    const seenKeys = new Set();
    const dedupedParticipants = participants.filter(p => {
      const key = p.member?.index
        ? String(p.member.index).trim()
        : normalizeDiacritics(p.rawName || '').toLowerCase().trim();
      if (!key || seenKeys.has(key)) return false;
      seenKeys.add(key);
      return true;
    });

    setParsedParticipants(dedupedParticipants);
    setManualOverrides({});
    setResults({ matched, unmatched });
    return dedupedParticipants;
  }, [minDurationThreshold, findMemberFast]);

  const loadMeetingAttendance = useCallback((m) => {
    if (!m) return;
    const mId = m.id || m.code || m.date;
    const listKey = getStorageKey(`meeting_${mId}_list`);

    let savedListText = null;
    try {
      savedListText = localStorage.getItem(listKey) || (m.code ? localStorage.getItem(getStorageKey(`meeting_${m.code}_list`)) : null);
    } catch {}

    const saved = getSavedMeetingAttendance(m);
    let participants = null;

    // Supabase jako Single Source of Truth: pierwszeństwo mają rekordy z bazy
    const hasSupabaseRecords = (Array.isArray(m.participantRecords) && m.participantRecords.length > 0) ||
                               (Array.isArray(m.attendees) && m.attendees.length > 0);

    if (hasSupabaseRecords) {
      if (Array.isArray(m.participantRecords) && m.participantRecords.length > 0) {
        participants = m.participantRecords;
      } else if (Array.isArray(m.attendees) && m.attendees.length > 0) {
        participants = m.attendees.map((idx, i) => {
          return resolveParticipantFromSavedIndex(idx, members, FACULTY_SUPERVISORS, i);
        });
      }
    } else if (saved) {
      if (Array.isArray(saved) && saved.length > 0) {
        participants = saved;
      } else if (Array.isArray(saved.attendees) && saved.attendees.length > 0) {
        participants = saved.attendees;
      } else if (Array.isArray(saved.confirmedIndexes) && saved.confirmedIndexes.length > 0) {
        participants = saved.confirmedIndexes.map((idx, i) => {
          return resolveParticipantFromSavedIndex(idx, members, FACULTY_SUPERVISORS, i);
        });
      }
    }

    if (Array.isArray(participants) && participants.length > 0) {
      participants = participants.map((p, i) => {
        if (p && typeof p === 'object' && p.fullName && (p.member || p.isSupervisor || p.isSpeaker || p.isGuest)) return p;
        return resolveParticipantFromSavedIndex(p, members, FACULTY_SUPERVISORS, i);
      }).filter(Boolean);
    }

    if (hasSupabaseRecords && participants && participants.length > 0) {
      // Supabase SSOT: synchronizujemy pole tekstowe i parsedParticipants bezpośrednio ze stanem bazy
      setParsedParticipants(participants);
      const preview = participants.map(p => {
        const displayName = p.fullName || p.rawName || p.name || p.member?.fullName || p.nrIndeksu || p.index || 'Uczestnik';
        return `${displayName}\t${p.joinTime || '18:00'}\t${p.durationStr || `${p.durationMinutes || 60} min`}`;
      }).join('\n');
      setRawList(preview);
      try {
        localStorage.setItem(listKey, preview);
        if (m.code) localStorage.setItem(getStorageKey(`meeting_${m.code}_list`), preview);
      } catch {}
    } else if (participants && participants.length > 0) {
      // Rekordy zhydratowane w localStorage (`crm_attendance_*`) wygrywają ze starym surowym tekstem `savedListText`
      setParsedParticipants(participants);
      const preview = participants.map(p => {
        const displayName = p.fullName || p.rawName || p.name || p.member?.fullName || p.nrIndeksu || p.index || 'Uczestnik';
        return `${displayName}\t${p.joinTime || '18:00'}\t${p.durationStr || `${p.durationMinutes || 60} min`}`;
      }).join('\n');
      setRawList(preview);
      try {
        localStorage.setItem(listKey, preview);
        if (m.code) localStorage.setItem(getStorageKey(`meeting_${m.code}_list`), preview);
      } catch {}
    } else if (savedListText && savedListText.trim()) {
      setRawList(savedListText);
      const lines = savedListText.split('\n').map(l => l.trim()).filter(Boolean);
      processAttendanceFromLines(lines, minDurationThreshold, m);
    } else {
      setParsedParticipants([]);
      setRawList('');
    }
  }, [getStorageKey, members, minDurationThreshold, processAttendanceFromLines]);

  const handleSelectMeeting = useCallback((m, forceOpenModal = false) => {
    if (!m) return;
    const mId = m.id || m.code || m.date;
    // 1. Natychmiastowa reakcja podświetlenia w UI (INP < 50 ms)
    setActiveMeetingId(mId);

    // 2. Nieblokujące ładowanie danych i aktualizacja widoku w tle (React 18 Concurrent)
    startTransition(() => {
      setSelectedMeeting(m);
      setResults(null);
      setSheetFeedback(null);
      setAttendeeSearchQuery('');
      loadMeetingAttendance(m);
    });

    // 3. Przełączenie widoku na szczegóły spotkania na mobile (< 1024px)
    setMobileActiveView('details');
    if (forceOpenModal) {
      setIsMobileAttendanceModalOpen(true);
    }
  }, [loadMeetingAttendance]);

  function findMemberMatch(nameOrIndex) {
    if (!nameOrIndex) return null;
    return findMemberFast(nameOrIndex);
  }

  function recalculateAttendance(participantsList, overrides, threshold = minDurationThreshold) {
    const updated = participantsList.map(p => {
      if (p.role === 'supervisor' || p.role === 'speaker' || p.role === 'guest') {
        return p;
      }
      const isOverThreshold = p.durationMinutes >= threshold;
      const hasManualOverride = overrides[p.id] !== undefined;
      const isApproved = hasManualOverride ? overrides[p.id] : isOverThreshold;

      let status = 'approved';
      if (!isApproved) {
        status = 'rejected_short_time';
      }
      if (!p.member) {
        status = isApproved ? 'approved_unmatched' : 'unmatched';
      }

      return {
        ...p,
        isEligible: isApproved,
        manualApproved: isApproved,
        hasManualOverride,
        status,
      };
    });

    setParsedParticipants(updated);

    if (selectedMeeting) {
      const storageKey = getMeetingStorageKey(selectedMeeting);
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated));
      } catch {}
    }

    return updated;
  }

  async function persistVerifiedParticipantsToSupabase(participantsList, targetMeeting, { toastSuccessMsg = null } = {}) {
    if (!targetMeeting || !Array.isArray(participantsList)) return;
    const activeOrgId = currentOrg?.id || 'skn_seksuologii';
    const meetCode = String(targetMeeting?.code || targetMeeting?.id || 'M00').replace(/\s+/g, ' ').trim();
    const meetDate = targetMeeting?.date || new Date().toISOString().slice(0, 10);

    const verifiedList = participantsList
      .filter(p => p.manualApproved)
      .map((p, idx) => {
        const safeRawName = String(p.rawName || '').trim();
        const isSup = isSupervisorAttendee(p);
        const isSpk = !isSup && (p.role === 'speaker' || p.isSpeaker);
        const rawGst = !isSup && !isSpk && (p.role === 'guest' || p.rola === 'Gość' || p.isGuest || p.isExternalGuest);
        const nrIndeksu = (!isSup && !isSpk && !rawGst)
          ? String(p.member?.index || p.nrIndeksu || p.index || (isMonikaLyniewska(safeRawName) ? '34327' : (safeRawName.match(/\d{4,6}/)?.[0] || ''))).replace(/\D/g, '').trim()
          : (isSup ? '[OPIEKUN]' : (isSpk ? '[SPEAKER]' : ''));
        const isGst = rawGst || (!isSup && !isSpk && !nrIndeksu && p.role !== 'member');
        let name = String(p.member?.fullName || p.fullName || p.name || safeRawName || '').replace(/^\[(?:OPIEKUN|SPEAKER|PRELEGENT|GOŚĆ|GOSC)\]:\s*/i, '').trim();
        if (isSup) {
          name = name.replace(/^(mgr\s+)+/i, 'mgr ');
        }
        if (/^\d+$/.test(name) && nrIndeksu && !isSup && !isSpk) {
          name = (p.member && !/^\d+$/.test(p.member.fullName || '')) ? p.member.fullName : '';
        }
        if (!name && !nrIndeksu) {
          name = isGst ? `Gość #${idx + 1}` : (isSup ? `Opiekun #${idx + 1}` : `Uczestnik #${idx + 1}`);
        }
        const rola = String(isSup ? 'Opiekun' : (isSpk ? 'Prelegent' : (isGst ? 'Gość' : 'Członek koła'))).trim();
        const totalEventDays = calculateEventDays(targetMeeting?.startDate || targetMeeting?.date, targetMeeting?.endDate);
        const attendeeDays = typeof p.daysAttended === 'number' && p.daysAttended > 0 ? Math.min(totalEventDays, p.daysAttended) : totalEventDays;
        const extraActs = Array.isArray(p.activities) ? p.activities : [];
        const breakdown = calculateEventPointsBreakdown(targetMeeting, weights || {}, {
          ...p,
          daysAttended: attendeeDays,
          activities: extraActs,
        });
        const computedPoints = (isSup || isSpk || isGst) ? 0 : breakdown.totalPoints;
        const defaultActivityDesc = extraActs.length > 0
          ? `Obecność + aktywności (${extraActs.join(', ')})`
          : (breakdown.isConferenceOrDelegation
              ? `Udział w konferencji/delegacji (${attendeeDays} dni)`
              : (breakdown.isParticipantOnline ? 'Obecność na spotkaniu online' : 'Obecność na spotkaniu stacjonarnym'));
        return {
          nrIndeksu: nrIndeksu || '',
          name,
          fullName: name,
          rawName: isSup ? (name.startsWith('[OPIEKUN]') ? name : `[OPIEKUN]: ${name}`) : (safeRawName || name),
          joinTime: p.joinTime || '',
          durationMinutes: p.durationMinutes ?? null,
          durationStr: p.durationStr || '',
          activities: extraActs,
          daysAttended: attendeeDays,
          rola,
          role: isSup ? 'supervisor' : (isSpk ? 'speaker' : (isGst ? 'guest' : 'member')),
          isSupervisor: isSup,
          isSpeaker: isSpk,
          isGuest: isGst,
          punkty: computedPoints,
          points: computedPoints,
          trybUdzialu: breakdown.isParticipantOnline ? 'ONLINE' : 'STACJONARNY',
          opisAktywnosci: p.opisAktywnosci || defaultActivityDesc
        };
      })
      .filter(p => p.nrIndeksu || p.name);

    setIsSavingAttendance(true);
    setSheetFeedback(null);
    try {
      await saveMeetingAttendanceToSupabase({
        kodSpotkania: meetCode,
        dataSpotkania: meetDate,
        obecnosci: verifiedList,
        orgId: activeOrgId,
        sourceMeetingId: targetMeeting?.id || null
      });

      const confirmedIndexes = verifiedList.map(item => item.isSupervisor ? (item.name.startsWith('[OPIEKUN]') ? item.name : `[OPIEKUN]: ${item.name}`) : (item.nrIndeksu || item.name)).filter(Boolean);
      setCustomMeetings(prev => prev.map(m => (m.id === targetMeeting?.id || m.code === targetMeeting?.code) ? { ...m, isNewlyCreated: false } : m));
      setSelectedMeeting(prev => prev ? ({
        ...prev,
        isNewlyCreated: false,
        attendees: confirmedIndexes,
        participantRecords: participantsList,
      }) : null);

      const attendancePayload = {
        organization_id: activeOrgId,
        orgName: currentOrg?.name || '',
        orgTag: currentOrg?.tag || '',
        meetingId: targetMeeting.id,
        meetingDate: targetMeeting.date,
        date: targetMeeting.date,
        meetingCode: targetMeeting.code,
        code: targetMeeting.code,
        academicYear: targetMeeting.academicYear || (targetMeeting.date >= '2026-10-01' ? '2026/2027' : '2025/2026'),
        attendees: participantsList,
        allVerifiedList: verifiedList,
        obecnosci: verifiedList,
        participantRecords: participantsList,
        confirmedIndexes,
        confirmedCount: confirmedIndexes.length,
        savedAt: new Date().toISOString(),
      };

      if (typeof window !== 'undefined' && window.localStorage) {
        const keys = getMeetingAttendanceStorageKeys(activeOrgId, targetMeeting);
        keys.forEach(k => {
          try {
            localStorage.setItem(k, JSON.stringify(attendancePayload));
          } catch {}
        });

        const preview = verifiedList.map(p => {
          const displayName = p.fullName || p.rawName || p.name || p.nrIndeksu || 'Uczestnik';
          return `${displayName}\t${p.joinTime || '18:00'}\t${p.durationStr || `${p.durationMinutes || 60} min`}`;
        }).join('\n');
        const mListId = targetMeeting.id || targetMeeting.code || targetMeeting.date;
        try {
          if (mListId) localStorage.setItem(getStorageKey(`meeting_${mListId}_list`), preview);
          if (targetMeeting.code) localStorage.setItem(getStorageKey(`meeting_${targetMeeting.code}_list`), preview);
        } catch {}
        setRawList(preview);
      }

      // Synchronizacja total_participants w meeting_metadata również przy zapisie z mobilnego modala / prawego paska
      const meetKey = getNormalizedMeetingKey(targetMeeting);
      if (meetKey) {
        const currentMeta = (meetingMetadataMap && meetingMetadataMap[meetKey]) || {};
        const confirmedCount = confirmedIndexes.length;
        const totalHeadcount = currentMeta.total_participants && Number(currentMeta.total_participants) > confirmedCount
          ? Number(currentMeta.total_participants)
          : confirmedCount;
        const currentMeetingType =
          (targetMeeting?.id && customTypes?.[targetMeeting.id]) ||
          (targetMeeting?.code && customTypes?.[targetMeeting.code]) ||
          currentMeta.meeting_type ||
          targetMeeting?.meetingType ||
          targetMeeting?.type ||
          getMeetingType(targetMeeting, customTypes) ||
          'mandatory';

        saveMeetingMetadataToSupabase({
          organization_id: activeOrgId,
          meeting_key: meetKey,
          title: targetMeeting?.title || currentMeta.title || '',
          meeting_date: targetMeeting?.date || currentMeta.meeting_date || null,
          meeting_type: currentMeetingType,
          total_participants: totalHeadcount,
          co_organizers: currentMeta.co_organizers || targetMeeting?.coOrganizers || [],
          custom_payload: {
            ...(currentMeta.custom_payload || {}),
            ...(targetMeeting?.isCustom ? { isCustom: true } : {}),
            ...(targetMeeting?.endDate ? { endDate: targetMeeting.endDate } : {}),
            ...(targetMeeting?.daysCount ? { daysCount: targetMeeting.daysCount } : {}),
            ...(targetMeeting?.eventMode ? { eventMode: targetMeeting.eventMode } : {}),
          }
        }).then(savedMeta => {
          if (savedMeta) {
            setMeetingMetadataMap(prev => ({
              ...prev,
              [meetKey]: savedMeta,
              ...(targetMeeting?.code ? { [targetMeeting.code]: savedMeta } : {}),
              ...(targetMeeting?.id ? { [targetMeeting.id]: savedMeta } : {}),
            }));
          }
        }).catch(err => console.warn('Błąd zapisu meeting_metadata:', err));
      }

      onMarkAttendance(targetMeeting.id, confirmedIndexes, attendancePayload);
      setLocalStorageVersion(v => v + 1);
      if (toastSuccessMsg) {
        showToast(toastSuccessMsg, 'success');
      }
      return true;
    } catch (err) {
      const codePart = err?.code || err?.status ? `[${err.code || err.status}] ` : '';
      const errMsg = `Błąd zapisu obecności do Supabase: ${codePart}${err?.message || String(err)}`;
      console.error('[MeetingsTab.persistVerifiedParticipantsToSupabase]', err);
      setSheetFeedback({ ok: false, error: errMsg });
      showToast(errMsg, 'error');
      return false;
    } finally {
      setIsSavingAttendance(false);
    }
  }

  async function handleSaveSidebarAttendance() {
    if (isViewer) { showToast('Brak uprawnień do modyfikacji danych (konto w trybie tylko do odczytu).'); return; }
    if (!selectedMeeting || parsedParticipants.length === 0) return;
    await persistVerifiedParticipantsToSupabase(parsedParticipants, selectedMeeting, {
      toastSuccessMsg: 'Obecności zostały zapisane bezpośrednio w bazie Supabase!'
    });
  }

  const handleLoadAllMembersAsParticipants = useCallback(() => {
    if (!members || members.length === 0) {
      showToast('Brak członków w bazie koła.');
      return;
    }
    const activeMembers = members.filter(m => m && (m.status === 'active' || !m.status) && !isFormerMemberRecord(m));
    const existingKeys = new Set(
      parsedParticipants.map(p => (p.member?.index || p.nrIndeksu || p.index || p.fullName || p.rawName || '').trim().toLowerCase())
    );

    const newParticipantsToAdd = activeMembers
      .filter(m => !existingKeys.has((m.index || m.index_number || m.fullName || `${m.firstName || ''} ${m.lastName || ''}`).trim().toLowerCase()))
      .map((m, idx) => ({
        id: `p_member_${m.id || m.index || idx}_${Date.now()}`,
        rawName: m.fullName || `${m.firstName || ''} ${m.lastName || ''}`.trim() || 'Członek koła',
        fullName: m.fullName || `${m.firstName || ''} ${m.lastName || ''}`.trim(),
        nrIndeksu: m.index || m.index_number || '',
        index: m.index || m.index_number || '',
        email: m.email || '',
        member: m,
        role: 'member',
        durationMinutes: 60,
        durationStr: '60 min',
        isEligible: false,
        manualApproved: false,
        hasManualOverride: true,
        status: 'unmatched',
      }));

    if (parsedParticipants.length === 0) {
      setParsedParticipants(newParticipantsToAdd);
      showToast(`Załadowano listę ${newParticipantsToAdd.length} członków koła.`);
    } else if (newParticipantsToAdd.length > 0) {
      setParsedParticipants(prev => [...prev, ...newParticipantsToAdd]);
      showToast(`Dopisano ${newParticipantsToAdd.length} członków koła do listy.`);
    } else {
      showToast('Wszyscy aktywni członkowie koła znajdują się już na liście.');
    }
  }, [members, parsedParticipants]);

  const handleAddMemberToAttendance = useCallback((memberOrName, isGuest = false) => {
    if (!memberOrName) return;
    let newEntry;
    if (typeof memberOrName === 'object' && (memberOrName.fullName || memberOrName.firstName || memberOrName.lastName)) {
      const m = memberOrName;
      const cleanName = m.fullName || `${m.firstName || ''} ${m.lastName || ''}`.trim() || 'Członek koła';
      const cleanIndex = String(m.index || m.index_number || m.nrIndeksu || '').trim();
      newEntry = {
        id: `p_member_${m.id || cleanIndex || Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        rawName: cleanName,
        fullName: cleanName,
        nrIndeksu: cleanIndex,
        index: cleanIndex,
        email: m.email || '',
        member: m,
        role: isGuest ? 'guest' : 'member',
        roleDisplay: isGuest ? 'Gość' : 'Członek koła',
        durationMinutes: 60,
        durationStr: '60 min',
        isEligible: true,
        manualApproved: true,
        hasManualOverride: true,
        status: 'approved',
      };
    } else {
      const name = String(memberOrName).trim();
      if (!name) return;
      newEntry = {
        id: `p_custom_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        rawName: name,
        fullName: name,
        nrIndeksu: '',
        index: '',
        email: '',
        role: isGuest ? 'guest' : 'member',
        roleDisplay: isGuest ? 'Gość' : 'Uczestnik',
        durationMinutes: 60,
        durationStr: '60 min',
        isEligible: true,
        manualApproved: true,
        hasManualOverride: true,
        status: 'approved',
      };
    }

    setParsedParticipants(prev => {
      const exists = prev.some(p => {
        if (newEntry.member && p.member && (p.member.id === newEntry.member.id || (p.index && p.index === newEntry.index))) return true;
        const pName = (p.fullName || p.rawName || (p.member ? (p.member.fullName || `${p.member.firstName} ${p.member.lastName}`) : '')).trim().toLowerCase();
        return pName === newEntry.fullName.trim().toLowerCase();
      });
      if (exists) {
        showToast(`Uczestnik "${newEntry.fullName}" jest już na liście.`, 'info');
        return prev;
      }
      showToast(`Dopisano "${newEntry.fullName}" (status: Obecny).`, 'success');
      return [newEntry, ...prev];
    });

    setAttendeeSearchQuery('');
  }, []);

  const handleMobileCsvUpload = useCallback((e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result || '';
        if (!text.trim()) {
          showToast('Wskazany plik CSV jest pusty.', 'warning');
          return;
        }

        const currentMeeting = currentSelectedMeeting || selectedMeeting || activeMeetings[0];
        const { parsedList, matched, unmatched } = parseAttendanceInput(text, {
          members,
          supervisors: FACULTY_SUPERVISORS,
          aliasesMap: {},
          minDurationThreshold: minDurationThreshold || 15,
        });

        if (!parsedList || parsedList.length === 0) {
          showToast('Nie rozpoznano żadnych uczestników w pliku CSV.', 'warning');
          return;
        }

        setRawList(text);
        setParsedParticipants(parsedList);
        setResults({ matched, unmatched });

        if (currentMeeting) {
          const listKey = getStorageKey(`meeting_${currentMeeting.id || currentMeeting.code || currentMeeting.date}_list`);
          try {
            localStorage.setItem(listKey, text);
          } catch {}
        }

        showToast(`Zaimportowano ${parsedList.length} uczestników z pliku CSV.`, 'success');
      } catch (err) {
        console.error('Błąd podczas parsowania CSV na telefonie:', err);
        showToast(`Błąd odczytu pliku CSV: ${err.message || err}`, 'error');
      }
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  }, [currentSelectedMeeting, selectedMeeting, activeMeetings, members, minDurationThreshold, getStorageKey]);

  const handleProcessAttendance = (overrideText = null) => {
    try {
      console.log("--- START PARSOWANIA SPOTKANIA ---");
      const rawText = (typeof overrideText === 'string' ? overrideText : rawList) || "";
      if (!rawText.trim()) {
        showToast("Pole z listą obecności jest puste. Wklej dane z Google Meet lub wgraj plik CSV.");
        return;
      }

      // Ensure a meeting is selected
      const currentMeeting = selectedMeeting || currentSelectedMeeting || activeMeetings[0] || {
        id: 'M01',
        code: 'M01',
        title: 'Spotkanie',
        date: new Date().toISOString().slice(0, 10),
      };
      if (!selectedMeeting) {
        setSelectedMeeting(currentMeeting);
      }

      const { parsedList, matched, unmatched } = parseAttendanceInput(rawText, {
        members,
        supervisors: FACULTY_SUPERVISORS,
        aliasesMap: {},
        minDurationThreshold: minDurationThreshold || 15,
      });

      console.log(`Pomyślnie sparsowano: ${parsedList.length} uczestników. Otwieram modal.`);
      console.info("Sparsowano wierszy:", parsedList.length);

      // Ustawienie stanu i natychmiastowe otwarcie modala
      setParsedParticipants(parsedList);
      setManualOverrides({});
      setResults({ matched, unmatched });

      const storageKey = getMeetingStorageKey(currentMeeting);
      try {
        localStorage.setItem(storageKey, JSON.stringify(parsedList));
      } catch {}

      setIsModalOpen(true);
    } catch (error) {
      console.error("BŁĄD PODCZAS PARSOWANIA:", error);
      showToast("Wystąpił błąd parsowania: " + (error.message || error));
    }
  };

  // ── Drag & Drop oraz File Upload CSV ────────────────────────────────────────
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result || '';
      setRawList(text);
      setResults(null);
      handleProcessAttendance(text);
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingOver) setIsDraggingOver(true);
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDraggingOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      const file = files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result || '';
        setRawList(text);
        setResults(null);
        handleProcessAttendance(text);
      };
      reader.readAsText(file, 'UTF-8');
    }
  };

  async function handleFetchFromSheet() {
    if (!selectedMeeting) return;
    const requestedMeetingId = selectedMeeting.id || selectedMeeting.code || selectedMeeting.date;
    setFetchingSheet(true);
    setSheetFeedback(null);
    try {
      const res = await fetchMeetingAttendanceFromSupabase(selectedMeeting.code || selectedMeeting.id, null, members, currentOrg?.id, selectedMeeting.date, selectedMeeting.id);

      // Zabezpieczenie przed race condition: weryfikacja czy spotkanie jest nadal aktywne
      const currentActiveId = selectedMeetingRef.current?.id || selectedMeetingRef.current?.code || selectedMeetingRef.current?.date;
      if (currentActiveId !== requestedMeetingId) {
        console.warn('[MeetingsTab] Zignorowano odpowiedź sieciową dla nieaktywnego już spotkania:', requestedMeetingId);
        return;
      }

      if (res.ok && res.participants?.length > 0) {
        setSheetFeedback({ ok: true, message: `Wczytano ${res.participants.length} uczestników z bazy Supabase` });

        // Map to lines
        const lines = res.participants.map(p => `${p.rawName}\t${p.joinTime}\t${p.durationStr}`);
        const rawText = lines.join('\n');
        setRawList(rawText);
        await processAttendanceFromLines(lines, minDurationThreshold, selectedMeetingRef.current);
      } else {
        setSheetFeedback({ ok: false, error: res.error || 'Nie odnaleziono zapisanych obecności w bazie Supabase.' });
      }
    } catch (err) {
      setSheetFeedback({ ok: false, error: err.message || 'Błąd odczytu z bazy Supabase' });
    } finally {
      setFetchingSheet(false);
    }
  }

  async function handleClearAttendanceFromDB(targetMeeting = null) {
    if (isViewer) { showToast('Brak uprawnień do modyfikacji danych (konto w trybie tylko do odczytu).'); return; }
    // Bezpieczne pobranie obiektu spotkania (odrzucenie eventu click)
    const isActualMeeting = targetMeeting && typeof targetMeeting === 'object' && ('id' in targetMeeting || 'code' in targetMeeting);
    const m = isActualMeeting ? targetMeeting : selectedMeeting;

    if (!m) return;

    const cleanMeetCode = (c) => String(c || '').replace(/^\[.*?\]\s*/, '').replace(/\s+/g, ' ').trim();
    const rawCode = m.code || m.id || '';
    const meetCode = cleanMeetCode(rawCode);

    setIsClearingAttendance(true);

    try {
      // 1. Usunięcie obecności bezpośrednio z tabeli attendance w Supabase
      await deleteMeetingAttendanceFromSupabase(m.code || meetCode || m.id, m.date || m.start_dt, currentOrg?.id, m.id);

      // 2. Aktualizacja wybranego spotkania w stanie lokalnym
      if (selectedMeeting && (selectedMeeting.id === m.id || selectedMeeting.code === m.code)) {
        setRawList('');
        setResults(null);
        setParsedParticipants([]);
        setManualOverrides({});
        setSelectedMeeting(prev => prev ? ({
          ...prev,
          attendees: [],
          attendeesCount: 0,
          attendanceCount: 0,
          confirmedCount: 0,
          participantRecords: [],
          status: 'Zaplanowane',
          listaObecnosci: []
        }) : null);
      }

      // 3. Wyczyszczenie pamięci podręcznej localStorage dla tego spotkania
      const cleanCode = cleanMeetCode(m.code || '');
      const mId = m.id || m.code;
      const rawCode = m.code || m.id || '';
      const dateKey = m.date || m.start_dt ? String(m.date || m.start_dt).split('T')[0] : '';
      const keysToRemove = [
        dateKey ? getStorageKey(`crm_attendance_${dateKey}`) : null,
        dateKey ? `crm_attendance_${dateKey}` : null,
        dateKey ? `attendance_${dateKey}` : null,
        dateKey ? `skn_attendance_${dateKey}` : null,
        dateKey ? getStorageKey(`meeting_${dateKey}_list`) : null,
        dateKey ? `meeting_${dateKey}_list` : null,
        rawCode ? getStorageKey(`crm_attendance_${rawCode}`) : null,
        rawCode ? `crm_attendance_${rawCode}` : null,
        rawCode ? `attendance_${rawCode}` : null,
        rawCode ? `skn_attendance_${rawCode}` : null,
        rawCode ? getStorageKey(`meeting_${rawCode}_list`) : null,
        rawCode ? `meeting_${rawCode}_list` : null,
        cleanCode ? `skn_attendance_${cleanCode}` : null,
        m.id ? `skn_attendance_${m.id}` : null,
        getStorageKey(`crm_attendance_${m.id}`),
        m.code ? getStorageKey(`crm_attendance_${m.code}`) : null,
        cleanCode ? getStorageKey(`crm_attendance_${cleanCode}`) : null,
        getStorageKey(`meeting_${mId}_list`),
        m.code ? getStorageKey(`meeting_${m.code}_list`) : null,
        cleanCode ? getStorageKey(`meeting_${cleanCode}_list`) : null,
        `crm_attendance_${m.id}`,
        m.code ? `crm_attendance_${m.code}` : null,
        cleanCode ? `crm_attendance_${cleanCode}` : null,
        `attendance_${m.id}`,
        m.code ? `attendance_${m.code}` : null,
        cleanCode ? `attendance_${cleanCode}` : null,
        `meeting_${mId}_list`,
        m.code ? `meeting_${m.code}_list` : null,
        cleanCode ? `meeting_${cleanCode}_list` : null,
        getMeetingStorageKey(m)
      ].filter(Boolean);

      keysToRemove.forEach(k => {
        try { localStorage.removeItem(k); } catch (e) {}
      });

      // Usunięcie wpisów z bufora crm_ewidencja aktywnego koła
      try {
        const ewKey = getStorageKey ? getStorageKey('crm_ewidencja') : 'crm_ewidencja';
        const rawEwidencja = localStorage.getItem(ewKey);
        if (rawEwidencja) {
          const parsed = JSON.parse(rawEwidencja);
          if (Array.isArray(parsed)) {
            const filtered = parsed.filter(item => {
              const itemCode = cleanMeetCode(item.kodSpotkania || item.code || '');
              return itemCode !== meetCode && item.kodSpotkania !== rawCode && item.id !== m.id;
            });
            localStorage.setItem(ewKey, JSON.stringify(filtered));
          }
        }
      } catch (err) {
        console.warn('Błąd czyszczenia crm_ewidencja:', err);
      }

      // 4. Powiadomienie komponentu nadrzędnego o wyzerowaniu obecności
      if (typeof onMarkAttendance === 'function') {
        onMarkAttendance(m.id || m.code, [], {
          meetingId: m.id || m.code,
          meetingDate: m.date,
          meetingCode: m.code,
          attendees: [],
          confirmedIndexes: [],
          confirmedCount: 0,
          attendeesCount: 0,
          status: 'Zaplanowane',
          cleared: true,
          savedAt: new Date().toISOString(),
        });
      }

      setLocalStorageVersion(v => v + 1);

      const meetTitle = m.title || m.code || m.id;
      setSheetFeedback({ ok: true, message: `Obecności dla spotkania "${meetTitle}" zostały pomyślnie wyczyszczone.` });
    } catch (err) {
      console.error('Błąd usuwania obecności z bazy:', err);
      setSheetFeedback({ ok: false, error: 'Wystąpił błąd podczas usuwania obecności: ' + (err.message || err) });
    } finally {
      setIsClearingAttendance(false);
    }
  }

  async function handleToggleManualApproval(participantId) {
    if (isViewer) {
      showToast('Brak uprawnień do modyfikacji danych (konto w trybie tylko do odczytu).', 'error');
      return;
    }
    const part = parsedParticipants.find(p => p.id === participantId);
    if (!part) return;

    const currentApproved = part.manualApproved;
    const nextApproved = !currentApproved;

    const nextOverrides = {
      ...manualOverrides,
      [participantId]: nextApproved,
    };
    setManualOverrides(nextOverrides);

    const updatedParticipants = recalculateAttendance(parsedParticipants, nextOverrides);
    if (selectedMeeting && Array.isArray(updatedParticipants)) {
      await persistVerifiedParticipantsToSupabase(updatedParticipants, selectedMeeting, {
        toastSuccessMsg: nextApproved
          ? `Zapisano obecność (${part.fullName || part.rawName}) w Supabase.`
          : `Usunięto zaliczenie obecności (${part.fullName || part.rawName}) w Supabase.`
      });
    }
  }

  // ── Protocol / Meeting Minutes Handlers ────────────────────────────────────
  const handleOpenProtocolModal = () => {
    if (!selectedMeeting) return;
    const cleanYear = String(academicYear || '2025/2026').replace(/[\[\]]/g, '');
    const cleanCode = String(selectedMeeting.code || selectedMeeting.id || 'M01').replace(/[\[\]]/g, '').trim();
    const meetKey = getNormalizedMeetingKey(selectedMeeting);
    const remoteMeta =
      (meetKey && meetingMetadataMap?.[meetKey]) ||
      (selectedMeeting.id && meetingMetadataMap?.[selectedMeeting.id]) ||
      (selectedMeeting.code && meetingMetadataMap?.[selectedMeeting.code]) ||
      null;
    const savedProtocol = remoteMeta?.custom_payload?.protocol || getMeetingProtocol(currentOrg.id, cleanCode);
    const defNumber = `PROT/${(currentOrg.shortName || currentOrg.name || 'SKN').toUpperCase().replace(/[^A-Z0-9]/g, '')}/${cleanCode}/${cleanYear.replace(/20/g, '')}`;

    const currentSaved = getSavedMeetingAttendance(selectedMeeting);
    const confirmedCount = currentSaved?.confirmedCount ??
      (currentSaved?.confirmedIndexes?.length) ??
      (Array.isArray(currentSaved?.attendees) ? currentSaved.attendees.filter(p => (p.manualApproved !== false) && (p.member?.index || isSupervisorAttendee(p))).length : (selectedMeeting.attendeesCount || selectedMeeting.attendees?.length || 0));

    let currentAttendees = [];
    if (Array.isArray(currentSaved?.attendees) && currentSaved.attendees.length > 0) {
      currentAttendees = currentSaved.attendees
        .filter(p => (p.manualApproved !== false) && (p.member?.index || isSupervisorAttendee(p)))
        .map(p => ({
          name: p.member?.name || p.fullName || p.name || p.rawName,
          rawName: p.rawName,
          index: p.member?.index || (isSupervisorAttendee(p) ? '[OPIEKUN]' : ''),
          durationStr: p.durationStr || `${p.durationMinutes || 60} min`,
        }));
    } else if (parsedParticipants.length > 0) {
      currentAttendees = parsedParticipants
        .filter(p => (manualOverrides[p.id]?.status === 'approved' || (!manualOverrides[p.id] && p.status === 'approved') || isSupervisorAttendee(p)) && (p.member?.index || isSupervisorAttendee(p)))
        .map(p => ({
          name: p.member?.name || p.fullName || p.name || p.rawName,
          rawName: p.rawName,
          index: p.member?.index || (isSupervisorAttendee(p) ? '[OPIEKUN]' : ''),
          durationStr: p.durationStr || `${p.durationMinutes || 60} min`,
        }));
    }

    // 1. Dynamic event time calculation from calendar event data
    const getHHMM = (val) => {
      if (!val || typeof val !== 'string') return null;
      if (val.includes('T')) {
        const timePart = val.split('T')[1];
        const match = timePart.match(/^(\d{2}:\d{2})/);
        return match ? match[1] : null;
      }
      const match = val.match(/\b(\d{2}:\d{2})\b/);
      return match ? match[1] : null;
    };

    const startH = selectedMeeting.startTime || getHHMM(selectedMeeting.start_dt);
    const endH = selectedMeeting.endTime || getHHMM(selectedMeeting.end_dt);

    let calculatedTime = '18:00 - 19:30';
    if (startH && endH && startH !== endH) {
      calculatedTime = `${startH} - ${endH}`;
    } else if (startH) {
      calculatedTime = startH;
    } else if (selectedMeeting.time && typeof selectedMeeting.time === 'string' && selectedMeeting.time.trim()) {
      calculatedTime = selectedMeeting.time.trim();
    }

    // 2. Dynamic recorder from logged-in user profile / active session
    const activeUser = user || (() => {
      try {
        return JSON.parse(localStorage.getItem('crm_skn_auth_user') || localStorage.getItem('crm_skn_auth_session') || 'null');
      } catch {
        return null;
      }
    })();

    const cleanRecorderName = (name) => {
      if (!name || typeof name !== 'string') return '';
      return name
        .replace(/\s*\(\s*superadmin\s*\)/gi, '')
        .replace(/\s*\(\s*admin\s*\)/gi, '')
        .trim();
    };

    let defaultRecorder = 'Protokolant Zarządu Koła';
    if (activeUser?.name) {
      const cleanName = cleanRecorderName(activeUser.name);
      defaultRecorder = cleanName || 'Protokolant Zarządu Koła';
    }

    // 3. Dynamic content from calendar event description with prompt prefix
    const cleanDescription = (htmlOrText) => {
      if (!htmlOrText || typeof htmlOrText !== 'string') return '';
      return htmlOrText
        .replace(/<br\s*[\/]?>/gi, '\n')
        .replace(/<\/p>/gi, '\n\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .trim();
    };

    const rawEventDesc = selectedMeeting.notes || selectedMeeting.description || selectedMeeting.opis || selectedMeeting.rawDescription || selectedMeeting.details || '';
    const cleanEventDesc = cleanDescription(rawEventDesc);

    const fallbackContent = `W dniu ${selectedMeeting.formattedDate || selectedMeeting.date} odbyło się oficjalne spotkanie naukowe Koła ${currentOrg.shortName}. Prelegent przedstawił referat dotyczący zagadnień: „${selectedMeeting.title}”.\n\nW części dyskusyjnej członkowie koła aktywnie analizowali zaprezentowane studia przypadków oraz metodologię badań naukowych.`;

    const defaultContent = cleanEventDesc
      ? `[Przejrzyj poniższy opis z kalendarza, uzupełnij przebieg spotkania i dokonaj odpowiednich korekt]\n\n${cleanEventDesc}`
      : fallbackContent;

    if (savedProtocol) {
      setProtocolForm({
        protocolNumber: savedProtocol.protocolNumber || defNumber,
        date: savedProtocol.date || selectedMeeting.formattedDate || selectedMeeting.date || new Date().toISOString().slice(0, 10),
        time: savedProtocol.time || calculatedTime,
        location: savedProtocol.location || selectedMeeting.location || 'Google Meet / MS Teams (Tryb zdalny)',
        title: savedProtocol.title || selectedMeeting.title || '',
        speaker: savedProtocol.speaker || selectedMeeting.who || 'Zarząd Koła Naukowego',
        attendeesCount: savedProtocol.attendeesCount ?? confirmedCount,
        recorder: cleanRecorderName(savedProtocol.recorder) || defaultRecorder,
        agenda: savedProtocol.agenda || `1. Otwarcie spotkania naukowego ${cleanCode} przez Przewodniczącego Koła.\n2. Wystąpienie prelegenta (${selectedMeeting.who || 'Zarząd'}) na temat: „${selectedMeeting.title}”.\n3. Dyskusja naukowa z udziałem członków koła i sesja pytań (Q&A).\n4. Podsumowanie, wolne wnioski i ustalenie terminu kolejnego zebrania.`,
        content: savedProtocol.content || defaultContent,
        conclusions: savedProtocol.conclusions || `1. Przyjęto sprawozdanie z referatu ${cleanCode} do dorobku naukowego Koła.\n2. Zweryfikowano i zatwierdzono listę obecności (${formatPolishAttendeeCount(confirmedCount, 'nominative')}).\n3. Zaplanowano kolejne wystąpienie seminaryjne.`,
        includeAttendeesList: savedProtocol.includeAttendeesList ?? true,
        attendees: savedProtocol.attendees && savedProtocol.attendees.length > 0 ? savedProtocol.attendees : currentAttendees,
      });
    } else {
      setProtocolForm({
        protocolNumber: defNumber,
        date: selectedMeeting.formattedDate || selectedMeeting.date || new Date().toISOString().slice(0, 10),
        time: calculatedTime,
        location: selectedMeeting.location || 'Google Meet / MS Teams (Tryb zdalny)',
        title: selectedMeeting.title || '',
        speaker: selectedMeeting.who || 'Zarząd Koła Naukowego',
        attendeesCount: confirmedCount,
        recorder: defaultRecorder,
        agenda: `1. Otwarcie spotkania naukowego ${cleanCode} przez Przewodniczącego Koła.\n2. Wystąpienie prelegenta (${selectedMeeting.who || 'Zarząd'}) na temat: „${selectedMeeting.title}”.\n3. Dyskusja naukowa z udziałem członków koła i sesja pytań (Q&A).\n4. Podsumowanie, wolne wnioski i ustalenie terminu kolejnego zebrania.`,
        content: defaultContent,
        conclusions: `1. Przyjęto sprawozdanie z referatu ${cleanCode} do dorobku naukowego Koła.\n2. Zweryfikowano i zatwierdzono listę obecności (${formatPolishAttendeeCount(confirmedCount, 'nominative')}).\n3. Zaplanowano kolejne wystąpienie seminaryjne.`,
        includeAttendeesList: true,
        attendees: currentAttendees,
      });
    }
    setIsProtocolModalOpen(true);
  };

  const handleSaveProtocol = async () => {
    if (!selectedMeeting) return;
    if (isViewer) {
      showToast('Konto w trybie tylko do odczytu. Nie masz uprawnień do zapisu protokołu.');
      return;
    }
    const cleanCode = String(selectedMeeting.code || selectedMeeting.id || 'M01').replace(/[\[\]]/g, '').trim();
    const savedLocal = saveMeetingProtocol(currentOrg.id, cleanCode, protocolForm);
    setProtocolSaveStatus('Zapisywanie notatki w bazie Supabase...');

    try {
      const activeOrgId = (currentOrg?.id === 'skn-template' ? 'skn_seksuologii' : currentOrg?.id) || 'skn_seksuologii';
      const meetKey = getNormalizedMeetingKey(selectedMeeting);
      if (meetKey) {
        const currentMeta = (meetingMetadataMap && (meetingMetadataMap[meetKey] || meetingMetadataMap[selectedMeeting.id] || meetingMetadataMap[selectedMeeting.code])) || {};
        const currentMeetingType =
          (selectedMeeting?.id && customTypes?.[selectedMeeting.id]) ||
          (selectedMeeting?.code && customTypes?.[selectedMeeting.code]) ||
          currentMeta.meeting_type ||
          selectedMeeting?.meetingType ||
          selectedMeeting?.type ||
          getMeetingType(selectedMeeting, customTypes) ||
          'mandatory';

        const savedMeta = await saveMeetingMetadataToSupabase({
          organization_id: activeOrgId,
          meeting_key: meetKey,
          title: selectedMeeting?.title || currentMeta.title || '',
          meeting_date: selectedMeeting?.date || currentMeta.meeting_date || null,
          meeting_type: currentMeetingType,
          total_participants: Number(currentMeta.total_participants || selectedMeeting?.totalParticipants || selectedMeeting?.attendanceCount || protocolForm.attendeesCount || 0),
          co_organizers: currentMeta.co_organizers || selectedMeeting?.coOrganizers || [],
          custom_payload: {
            ...(currentMeta.custom_payload || {}),
            ...(selectedMeeting?.isCustom ? { isCustom: true } : {}),
            ...(selectedMeeting?.endDate ? { endDate: selectedMeeting.endDate } : {}),
            ...(selectedMeeting?.daysCount ? { daysCount: selectedMeeting.daysCount } : {}),
            ...(selectedMeeting?.eventMode ? { eventMode: selectedMeeting.eventMode } : {}),
            protocol: savedLocal || { ...protocolForm, updatedAt: new Date().toISOString() },
          },
        });

        if (savedMeta) {
          setMeetingMetadataMap(prev => ({
            ...prev,
            [meetKey]: savedMeta,
            ...(selectedMeeting?.code ? { [selectedMeeting.code]: savedMeta } : {}),
            ...(selectedMeeting?.id ? { [selectedMeeting.id]: savedMeta } : {}),
          }));
        }
      }
      setProtocolSaveStatus('Zapisano notatkę w bazie Supabase i rejestrze spotkania!');
      showToast('Zapisano protokół/notatkę w bazie Supabase.', 'success');
    } catch (err) {
      console.warn('[handleSaveProtocol] Błąd zapisu w Supabase, zachowano lokalnie:', err);
      setProtocolSaveStatus('Zapisano lokalnie (błąd synchronizacji z Supabase — spróbuj ponownie).');
    }
    setTimeout(() => setProtocolSaveStatus(null), 3500);
  };

  const handleSaveProtocolToDocsRepo = () => {
    if (!selectedMeeting) return;
    handleSaveProtocol();
    const cleanCode = String(selectedMeeting.code || selectedMeeting.id || 'M01').replace(/[\[\]]/g, '').trim();
    const newDoc = {
      id: `doc_prot_${cleanCode}_${Date.now()}`,
      code: protocolForm.protocolNumber,
      title: `Protokół ze spotkania ${cleanCode}: ${protocolForm.title}`,
      category: 'Protokoły Zebrań',
      date: protocolForm.date,
      status: 'Obowiązujący',
      description: `Oficjalny protokół ze spotkania naukowego ${cleanCode} z dnia ${protocolForm.date} (Liczba obecnych: ${protocolForm.attendeesCount}).`,
      driveUrl: '',
    };
    addDocumentToRegistry(currentOrg.id, newDoc);
    setProtocolSaveStatus('Zapisano i zarejestrowano w Dzienniku Dokumentów Koła!');
    setTimeout(() => setProtocolSaveStatus(null), 3500);
  };

  const handlePrintProtocol = () => {
    handleSaveProtocol();
    document.body.classList.add('printing-meeting-protocol');
    setIsPrintingProtocol(true);
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-meeting-protocol');
        setIsPrintingProtocol(false);
      }, 1500);
    }, 400);
  };

  useEffect(() => {
    if (!isPrintingProtocol) return;
    document.body.classList.add('printing-meeting-protocol');
    const handleAfterPrint = () => {
      document.body.classList.remove('printing-meeting-protocol');
      setIsPrintingProtocol(false);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      document.body.classList.remove('printing-meeting-protocol');
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [isPrintingProtocol]);

  // Count completed vs upcoming using SSOT getMeetingStatusInfo
  const completedCount = useMemo(() => {
    return activeMeetings.filter(m => {
      const key = m.id || m.code || m.date;
      const count = meetingsAttendanceCounts.get(key) || 0;
      return getMeetingStatusInfo(m, count).isCompleted;
    }).length;
  }, [activeMeetings, meetingsAttendanceCounts]);

  const upcomingCount = Math.max(0, activeMeetings.length - completedCount);
  const archivedCount = completedCount;

  // Dynamic counts for each meeting category in the current view
  const categoryCounts = useMemo(() => {
    const counts = {
      mandatory: 0,
      optional: 0,
      trigger_warning: 0,
      internal: 0,
    };

    activeMeetings.forEach(m => {
      const type = getMeetingType(m, customTypes);
      if (counts[type] !== undefined) {
        counts[type]++;
      } else {
        counts.mandatory++;
      }
    });

    return counts;
  }, [activeMeetings, customTypes]);

  const eligibleDenominatorMeetings = useMemo(() => {
    return activeMeetings.filter(m => isMeetingEligibleForDenominator(m, customTypes));
  }, [activeMeetings, customTypes]);

  const countMandatory = eligibleDenominatorMeetings.length;
  const countOptional = categoryCounts.optional;
  const countTrigger = categoryCounts.trigger_warning;
  const countInternal = categoryCounts.internal;
  const countNonMandatory = Math.max(0, activeMeetings.length - countMandatory);

  // Selected meeting active type config
  const selectedType = currentSelectedMeeting ? getMeetingType(currentSelectedMeeting, customTypes) : 'mandatory';
  const selectedTypeConfig = MEETING_TYPES[selectedType] || MEETING_TYPES.mandatory;

  // Verified attendance statistics (Aggregated by status "Zaliczono")
  const isSpeakerAttendee = (p) => p.role === 'speaker' || p.role === 'prelegent' || p.rola === 'speaker' || p.isSpeaker || String(p.rawName || '').includes('[SPEAKER]') || String(p.name || '').includes('[SPEAKER]');
  const isSupervisorAttendee = (p) =>
    p?.isSupervisor ||
    p?.role === 'supervisor' ||
    p?.rola === 'Opiekun' ||
    p?.rola === 'Opiekun Koła' ||
    p?.rola === 'supervisor' ||
    p?.status === 'supervisor' ||
    p?.nrIndeksu === '[OPIEKUN]' ||
    p?.index === '[OPIEKUN]' ||
    String(p?.rawName || '').includes('[OPIEKUN]') ||
    String(p?.name || '').includes('[OPIEKUN]') ||
    String(p?.fullName || '').includes('[OPIEKUN]') ||
    isFacultySupervisor(p?.rawName) ||
    isFacultySupervisor(p?.name) ||
    isFacultySupervisor(p?.fullName);

  const approvedParticipantsCount = parsedParticipants.filter(p => {
    if (isSupervisorAttendee(p) || isSpeakerAttendee(p)) return true;
    return p.manualApproved !== undefined ? p.manualApproved : (p.isEligible || p.status === 'approved' || p.status === 'Zaliczona');
  }).length;
  const rejectedParticipantsCount = parsedParticipants.filter(p => {
    if (isSupervisorAttendee(p) || isSpeakerAttendee(p)) return false;
    return p.manualApproved === false || (!p.manualApproved && !p.isEligible);
  }).length;
  const unmatchedParticipantsCount = parsedParticipants.filter(p => {
    if (p.member || isSupervisorAttendee(p) || isSpeakerAttendee(p) || isMonikaLyniewska(p.rawName)) return false;
    return true;
  }).length;

  // Filtered participants for sidebar search
  const filteredParticipants = useMemo(() => {
    if (!attendeeSearchQuery.trim()) return parsedParticipants;
    const q = attendeeSearchQuery.toLowerCase().trim();
    return parsedParticipants.filter(p => {
      const name = (p.fullName || p.rawName || p.name || (p.member ? (p.member.fullName || `${p.member.firstName} ${p.member.lastName}`) : '')).toLowerCase();
      const idx = String(p.member?.index || p.nrIndeksu || p.index || '').toLowerCase();
      return name.includes(q) || idx.includes(q);
    });
  }, [parsedParticipants, attendeeSearchQuery]);

  // Podpowiedzi z bazy członków koła do natychmiastowego dopisania jednym kliknięciem
  const memberSuggestions = useMemo(() => {
    const q = attendeeSearchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return (members || [])
      .filter(m => {
        if (!m) return false;
        const name = (m.fullName || `${m.firstName || ''} ${m.lastName || ''}`).trim().toLowerCase();
        const idx = String(m.index || m.index_number || m.nrIndeksu || '').trim().toLowerCase();
        if (name.includes(q) || (idx && idx.includes(q))) {
          const isAlreadyAdded = parsedParticipants.some(p => {
            if (p.member && p.member.id === m.id) return true;
            if (idx && (String(p.index || p.nrIndeksu || '').trim().toLowerCase() === idx)) return true;
            const pName = (p.fullName || p.rawName || '').trim().toLowerCase();
            return pName && pName === name;
          });
          return !isAlreadyAdded;
        }
        return false;
      })
      .slice(0, 5);
  }, [members, attendeeSearchQuery, parsedParticipants]);

  return (
    <div className="w-full max-w-full overflow-x-clip space-y-2.5 sm:space-y-3 -mt-2 sm:-mt-3 md:-mt-4">
      {/* Header controls for Academic Year & Calendar (Zwijana karta na mobile, stała na desktopie) */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl py-2 px-3 md:p-3.5 border border-slate-200 shadow-xs relative z-10 space-y-2 md:space-y-2.5">
        {/* Pasek zwijany na mobile (< 768px) */}
        <div className="flex md:hidden items-center justify-between w-full">
          <button
            type="button"
            onClick={() => setIsMobileFiltersOpen(prev => !prev)}
            className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
            aria-expanded={isMobileFiltersOpen}
          >
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Calendar size={14} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-800 truncate">
                  Filtry i kalendarz ({activeMeetings.length} spotkań)
                </span>
                {isMobileFiltersOpen ? (
                  <ChevronUp size={13} className="text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown size={13} className="text-slate-500 shrink-0" />
                )}
              </div>
              <p className="text-[10px] text-slate-500 truncate leading-tight mt-0.5">
                {academicYear === 'custom' ? 'Własny zakres dat' : `Rok ${academicYear}`} • {upcomingCount} nadchodzących
              </p>
            </div>
          </button>

          {/* Szybkie odświeżenie kalendarza na telefonie */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRefreshMeetings?.();
            }}
            disabled={loadingMeetings}
            title="Szybkie odświeżenie kalendarza"
            className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition cursor-pointer disabled:opacity-50 shrink-0 border border-slate-200/80 ml-2"
          >
            <RefreshCw size={13} className={loadingMeetings ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* Zawartość filtrów: ZAWSZE rozwinięta na desktopie (md:block), zwijana na telefonie */}
        <div className={`${isMobileFiltersOpen ? 'block' : 'hidden md:block'} space-y-2.5 pt-2.5 md:pt-0 border-t md:border-t-0 border-slate-100`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-800 flex items-center gap-2">
                <Calendar size={18} className="text-indigo-600" />
                Harmonogram & Kategoryzacja Spotkań
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                <span>Wszystkich spotkań: <strong>{activeMeetings.length}</strong></span>
                <span>•</span>
                <span className="text-emerald-700 font-medium">{upcomingCount} nadchodzących</span>
                <span>•</span>
                <span className="text-slate-500">{archivedCount} zakończonych</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              {/* Academic Year Dropdown */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Rok:</span>
                <select
                  value={academicYear}
                  onChange={e => onAcademicYearChange(e.target.value)}
                  className="text-xs border border-slate-200 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 bg-slate-50 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-300 cursor-pointer"
                >
                  {getAcademicYearOptions(2, 1).map(opt => (
                    <option key={opt.value} value={opt.value}>
                      Rok akademicki {opt.label}
                    </option>
                  ))}
                  <option value="custom">Własny zakres dat...</option>
                </select>
              </div>

              {/* Subcalendar Filter */}
              <CalendarSelector
                selectedSubcalendar={selectedSubcalendar || currentOrg?.subcalendarId || DEFAULT_CALENDAR_SUB_ID}
                onSubcalendarChange={onSubcalendarChange}
                subcalendars={subcalendars}
              />

              {/* Refresh Button */}
              <button
                onClick={onRefreshMeetings}
                disabled={loadingMeetings}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all shadow-xs disabled:opacity-50 shrink-0 cursor-pointer w-full sm:w-auto min-h-[36px] sm:min-h-0"
              >
                <RefreshCw size={13} className={loadingMeetings ? 'animate-spin' : ''} />
                <span className="sm:hidden">Odśwież</span>
                <span className="hidden sm:inline">Odśwież kalendarz</span>
              </button>
            </div>
          </div>

          {/* Custom date range inputs */}
          {academicYear === 'custom' && (
            <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-slate-100 bg-slate-50/50 p-3 rounded-xl">
              <div className="flex items-center gap-2">
                <label htmlFor="custom-start-date" className="text-xs font-semibold text-slate-600">Data od:</label>
                <input
                  id="custom-start-date"
                  name="customStartDate"
                  type="date"
                  value={customStartDate}
                  onChange={e => {
                    const val = e.target.value;
                    if (val && val.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(val) && parseInt(val.slice(0, 4), 10) >= 2020) {
                      onCustomDateChange(val, customEndDate);
                    }
                  }}
                  className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 font-medium"
                />
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="custom-end-date" className="text-xs font-semibold text-slate-600">Data do:</label>
                <input
                  id="custom-end-date"
                  name="customEndDate"
                  type="date"
                  value={customEndDate}
                  onChange={e => {
                    const val = e.target.value;
                    if (val && val.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(val) && parseInt(val.slice(0, 4), 10) >= 2020) {
                      onCustomDateChange(customStartDate, val);
                    }
                  }}
                  className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 font-medium"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Three-Column Master-Detail Layout with Resizable Sidebar */}
      <div
        ref={sidebarContainerRef}
        className="flex flex-col lg:flex-row items-start w-full h-full overflow-hidden"
        style={{ display: 'flex', width: '100%', height: '100%', overflow: 'hidden' }}
      >
        {/* ── Left Column: Resizable Navigation Sidebar (12.5vw - 25vw on lg+) ── */}
        <div
          style={{ '--sidebar-w': sidebarWidth }}
          className={`${(mobileActiveView === 'details' && selectedMeeting) ? 'hidden lg:block' : 'block'} w-full lg:w-[var(--sidebar-w)] lg:min-w-[12.5vw] lg:max-w-[25vw] shrink-0 overflow-y-auto space-y-2.5 pr-1.5 scrollbar-thin scrollbar-thumb-indigo-200`}
        >
          {/* Header with View Switcher (Active vs Trash) - ukryty na mobile (< md), widoczny na desktopie */}
          <div className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('active')}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg transition-all cursor-pointer text-[11px] ${
                viewMode === 'active'
                  ? 'bg-white text-indigo-900 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays size={12} className={viewMode === 'active' ? 'text-indigo-600' : 'text-slate-400'} />
              <span>Aktywne ({activeMeetings.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('trash')}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg transition-all cursor-pointer text-[11px] ${
                viewMode === 'trash'
                  ? 'bg-white text-rose-800 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-rose-700'
              }`}
            >
              <Trash2 size={12} className={viewMode === 'trash' ? 'text-rose-600' : 'text-slate-400'} />
              <span>Kosz ({trashList.length})</span>
            </button>
          </div>

          {/* ➕ Dodaj spotkanie button - ukryty na mobile (< md), widoczny na desktopie */}
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="hidden md:inline-flex w-full items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 text-white text-xs font-semibold hover:from-indigo-700 hover:to-indigo-800 shadow-xs transition-all cursor-pointer"
          >
            <Plus size={13} />
            <span>Dodaj spotkanie</span>
          </button>

          {/* Informacja o aktywnym widoku kosza na mobile */}
          {viewMode === 'trash' && (
            <div className="flex md:hidden items-center justify-between p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs shadow-2xs">
              <span className="flex items-center gap-1.5 font-bold">
                <Trash2 size={13} className="text-rose-600" />
                Kosz spotkań ({trashList.length})
              </span>
              <button
                type="button"
                onClick={() => setViewMode('active')}
                className="px-2 py-0.5 rounded-md bg-white border border-rose-200 text-[11px] font-bold text-rose-800 hover:bg-rose-50 cursor-pointer shadow-2xs"
              >
                Wróć do aktywnych
              </button>
            </div>
          )}

          {/* Scrollable Meeting Cards List */}
          <div className="space-y-2 max-h-[calc(100vh-210px)] md:max-h-[calc(100dvh-190px)] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-indigo-200">
            {viewMode === 'trash' ? (
              trashList.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-4 sm:p-6 text-center text-slate-400 text-xs">
                  <div className="w-10 h-10 mx-auto mb-2 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                    <Trash2 size={16} />
                  </div>
                  <div className="font-semibold text-slate-700 text-xs">Kosz jest pusty</div>
                  <p className="text-slate-400 mt-0.5 text-[11px]">Brak usuniętych spotkań.</p>
                </div>
              ) : (
                trashList.map(tm => {
                  const rawTrashCode = String(tm.code || tm.id || '').replace(/[\[\]]/g, '');
                  const cleanTrashCode = rawTrashCode
                    .replace(/\b20\d\d\/20\d\d\b/g, '')
                    .replace(/\b20\d\d\/\d\d\b/g, '')
                    .replace(/\b\d\d\/\d\d\b/g, '')
                    .replace(/^[\s•\-\/]+|[\s•\-\/]+$/g, '')
                    .trim() || rawTrashCode.trim();

                  return (
                    <div
                      key={tm.id || tm.code}
                      className="p-2.5 rounded-xl border border-rose-200/80 bg-rose-50/30 hover:bg-rose-50/60 transition-all flex flex-col gap-1.5 shadow-2xs text-xs"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-mono font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded border border-rose-200">
                          {cleanTrashCode}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {tm.formattedDate || tm.date}
                        </span>
                      </div>
                    <div className="text-[11px] font-bold text-slate-800 truncate" title={tm.title}>
                      {tm.title}
                    </div>
                    <div className="flex items-center justify-end gap-1 pt-1 border-t border-rose-100">
                      <button
                        type="button"
                        onClick={() => handleRestoreMeeting(tm)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-semibold transition cursor-pointer"
                        title="Przywróć spotkanie"
                      >
                        <RotateCcw size={10} />
                        <span>Przywróć</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMeetingToPermanentDelete(tm)}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white text-rose-600 hover:bg-rose-100 border border-rose-200 text-[10px] font-semibold transition cursor-pointer"
                        title="Usuń trwale"
                      >
                        <Trash2 size={10} />
                      </button>
                    </div>
                  </div>
                  );
                })
              )
            ) : activeMeetings.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 text-center text-slate-400 text-xs">
                Brak spotkań w wybranym okresie.
              </div>
            ) : (
              activeMeetings.map(m => {
                const meetingKey = m.id || m.code || m.date;
                const isSelected = activeMeetingId
                  ? (m.id === activeMeetingId || m.code === activeMeetingId || m.date === activeMeetingId)
                  : (currentSelectedMeeting?.id === m.id || currentSelectedMeeting?.code === m.code);
                const isUpcoming = m.isUpcoming;
                const type = getMeetingType(m, customTypes);
                const typeConfig = MEETING_TYPES[type] || MEETING_TYPES.mandatory;
                const count = meetingsAttendanceCounts.get(meetingKey) || 0;

                return (
                  <MeetingListItem
                    key={m.id || m.code || m.date}
                    meeting={m}
                    isSelected={isSelected}
                    isUpcoming={isUpcoming}
                    typeConfig={typeConfig}
                    count={count}
                    academicYear={academicYear}
                    onSelect={handleSelectMeeting}
                    onEdit={handleEditMeeting}
                  />
                );
              })
            )}
          </div>
        </div>

        {/* ── Resizer: Interactive divider between sidebar and main content ── */}
        <div
          onMouseDown={(e) => {
            e.preventDefault();
            setIsResizing(true);
          }}
          className={`hidden lg:flex items-center justify-center w-[5px] shrink-0 cursor-col-resize select-none z-10 transition-colors duration-150 self-stretch my-0.5 rounded-full group ${
            isResizing
              ? 'bg-indigo-500 shadow-xs'
              : 'hover:bg-indigo-400 bg-transparent hover:shadow-xs'
          }`}
          style={{
            width: '5px',
            cursor: 'col-resize',
            backgroundColor: isResizing ? '#6366f1' : 'transparent',
            transition: 'background-color 0.15s ease',
            flexShrink: 0,
            userSelect: 'none',
            zIndex: 10,
          }}
          title="Przeciągnij krawędź, aby dostosować szerokość panelu (12.5% - 25%)"
        >
          <div className={`w-[1px] h-8 rounded-full transition-colors ${
            isResizing ? 'bg-white' : 'bg-slate-300 group-hover:bg-indigo-200'
          }`} />
        </div>

        {/* ── Main Content Area: Middle Column + Right Column ── */}
        <div className={`${(mobileActiveView === 'details' && selectedMeeting) ? 'flex' : 'hidden lg:flex'} flex-1 min-w-0 w-full flex-col xl:flex-row gap-4 items-start pl-0 lg:pl-3 pt-2 lg:pt-0`}>
          {/* ── Middle Column: Main Details & Editing Panel (flex-1) ── */}
          <div className="flex-1 min-w-0 w-full flex flex-col gap-3">
          {!selectedMeeting ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 md:p-12 text-center text-slate-400 text-sm shadow-sm">
              <ClipboardList size={36} className="mx-auto mb-2 text-slate-300" />
              Wybierz spotkanie z listy po lewej stronie, aby edytować jego szczegóły, próg obecności lub przetworzyć dane z Google Meet.
            </div>
          ) : (
            <>
              {/* Mobile Back / Open Attendance Toolbar (Zawsze nad kartą spotkania, bez nakładania się) */}
              <div className="lg:hidden flex items-center justify-between gap-2 p-2 bg-indigo-50/90 border border-indigo-200 rounded-xl mb-3 shadow-2xs">
                <button
                  type="button"
                  onClick={() => {
                    setMobileActiveView('list');
                  }}
                  className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 hover:text-indigo-900 px-3 py-1.5 rounded-lg bg-white border border-indigo-200 shadow-2xs cursor-pointer active:scale-95 transition"
                >
                  <ArrowLeft size={14} className="shrink-0" />
                  <span className="whitespace-nowrap">Wróć do listy</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileAttendanceModalOpen(true)}
                  className="flex items-center gap-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 rounded-lg shadow-2xs cursor-pointer active:scale-95 transition"
                >
                  <Users size={14} className="shrink-0" />
                  <span className="whitespace-nowrap">Weryfikacja obecności ({approvedParticipantsCount})</span>
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 md:p-5 flex flex-col gap-4 shadow-sm">

              {/* Selected Meeting Banner: 2-wierszowy nagłówek na mobile, koniec z ucinaniem tytułu */}
              <div className={`rounded-2xl p-3 sm:px-4 sm:py-3.5 border flex flex-col gap-2.5 ${
                currentSelectedMeeting.isUpcoming
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-900'
              }`}>
                {/* Wiersz 1: ID Badge + Data/Godzina po lewej, Ikonki akcji po prawej */}
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 min-w-0 flex-wrap">
                    {/* ID Badge with inline edit */}
                    {isEditingCode ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="text"
                          value={editedCodeValue}
                          onChange={(e) => setEditedCodeValue(e.target.value.toUpperCase())}
                          className="w-20 px-2 py-0.5 text-xs font-mono font-bold bg-white text-slate-900 border border-indigo-400 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-300"
                          placeholder="np. M07"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveEditedCode();
                            if (e.key === 'Escape') setIsEditingCode(false);
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleSaveEditedCode}
                          className="p-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded transition cursor-pointer"
                          title="Zapisz nowy kod"
                        >
                          <Check size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingCode(false)}
                          className="p-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded transition cursor-pointer"
                          title="Anuluj"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 shrink-0">
                        <span className={`px-2 py-0.5 rounded-lg text-xs border font-mono font-bold ${
                          currentSelectedMeeting.isUpcoming
                            ? 'bg-emerald-200 border-emerald-300 text-emerald-900'
                            : 'bg-indigo-200 border-indigo-300 text-indigo-900'
                        }`}>
                          {formatMeetingCode(currentSelectedMeeting)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const clean = formatMeetingCode(currentSelectedMeeting);
                            setEditedCodeValue(clean);
                            setIsEditingCode(true);
                          }}
                          className="p-1 text-slate-400 hover:text-indigo-600 transition cursor-pointer rounded"
                          title="✏️ Zmień kod spotkania"
                        >
                          <Edit3 size={12} />
                        </button>
                      </div>
                    )}

                    {/* Sformatowana polska data i godziny */}
                    <span className="text-xs font-mono font-semibold text-slate-700 shrink-0">
                      {currentSelectedMeeting.formattedDate || currentSelectedMeeting.date}
                    </span>
                  </div>

                  {/* Kompaktowe ikonki edycji i usunięcia */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditMeeting(currentSelectedMeeting || selectedMeeting)}
                      className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-white/70 transition cursor-pointer rounded-lg border border-slate-200/60 sm:border-0"
                      title="Edytuj dane spotkania"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMeetingToTrash(currentSelectedMeeting)}
                      className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-100/70 transition cursor-pointer rounded-lg border border-rose-200/60 sm:border-0"
                      title="Przenieś to spotkanie do Kosza"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Wiersz 2: Pełny tytuł spotkania na 100% szerokości ekranu, bez ucinania truncate */}
                <div className="w-full">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug break-words">
                    {currentSelectedMeeting.title}
                  </h3>
                  {(currentSelectedMeeting.isSharedEvent || (currentSelectedMeeting.leadOrgId && currentSelectedMeeting.leadOrgId !== currentOrg?.id)) && (
                    <div className="mt-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-indigo-100/80 text-indigo-800 border border-indigo-200/80">
                        Wydarzenie współdzielone • organizator: {currentSelectedMeeting.leadOrgName || 'Koło Wiodące'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* ── Action Buttons: Protocol Minutes ── */}
              <div className="flex items-center gap-2 my-2.5">
                <button
                  type="button"
                  onClick={() => handleOpenProtocolModal(currentSelectedMeeting)}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-xl text-xs font-semibold hover:opacity-95 shadow-sm transition-all border border-indigo-900/50 cursor-pointer"
                >
                  <FileText className="w-5 h-5 shrink-0" size={20} />
                  <span>Utwórz Notatkę / Protokół ze spotkania</span>
                </button>
              </div>

              {/* ── Meeting Type Selector Card ── */}
              <div className="bg-slate-50/80 rounded-xl p-3.5 border border-slate-200/80 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <div>
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                      <Tag size={13} className="text-indigo-600" />
                      <span>Charakter spotkania:</span>
                    </span>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                      Obowiązkowe dla frekwencji: <strong className="text-emerald-700 font-bold">{countMandatory}</strong> | Pozostałe: <strong className="text-slate-700 font-bold">{countNonMandatory}</strong>
                    </p>
                  </div>
                  <span className={`self-start sm:self-auto text-xs font-bold w-auto max-w-full sm:max-w-xs inline-flex items-center gap-1.5 px-3 py-1 rounded-full border shrink-0 ${selectedTypeConfig.badgeClass}`}>
                    <MeetingTypeVectorIcon typeId={selectedType} size={14} />
                    <span className="text-left sm:text-center whitespace-normal leading-tight">{selectedTypeConfig.label}</span>
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 leading-tight">
                  {selectedTypeConfig.description}
                </p>

                {/* ── Meeting Categorization Selector ── */}
                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
                    {/* LEWA GRUPA: Wskaźniki statusu / charakteru spotkania (4 puste kółka wektorowe) */}
                    <div className="lg:col-span-7 flex flex-col gap-1.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-2 gap-2 flex-1">
                        {Object.entries(MEETING_TYPES)
                          .filter(([, cfg]) => cfg.group === 'status')
                          .map(([typeKey, typeCfg]) => {
                            const activeM = currentSelectedMeeting || selectedMeeting;
                            const isCurrent = getMeetingType(activeM, customTypes) === typeKey;

                            return (
                              <button
                                key={typeKey}
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  const targetId = activeM?.id || selectedMeeting?.id;
                                  handleSetMeetingType(targetId, typeKey);
                                }}
                                className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                                  isCurrent
                                    ? 'bg-white border-indigo-600 shadow-md ring-2 ring-indigo-300 text-slate-900 font-bold'
                                    : 'bg-white/75 border-slate-200 hover:bg-white hover:border-slate-300 text-slate-700 font-semibold'
                                }`}
                              >
                                <span className="shrink-0 flex items-center justify-center">
                                  <MeetingTypeVectorIcon typeId={typeKey} size={17} />
                                </span>
                                <span className="text-xs font-bold leading-snug flex-1">
                                  {typeCfg.label}
                                </span>
                              </button>
                            );
                          })}
                      </div>
                    </div>

                    {/* PRAWA GRUPA: Osobne kategorie formatu wydarzenia (Konferencja / Dyskusja, Warsztat / Szkolenie) */}
                    <div className="lg:col-span-5 flex flex-col gap-1.5 pt-2.5 lg:pt-0 border-t border-slate-200/80 lg:border-t-0 lg:border-l lg:border-slate-200/90 lg:pl-3.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-0.5">
                        Format / Kategoria wydarzenia
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-1 gap-2 flex-1">
                        {Object.entries(MEETING_TYPES)
                          .filter(([, cfg]) => cfg.group === 'format')
                          .map(([typeKey, typeCfg]) => {
                            const activeM = currentSelectedMeeting || selectedMeeting;
                            const isCurrent = getMeetingType(activeM, customTypes) === typeKey;

                            return (
                              <button
                                key={typeKey}
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  const targetId = activeM?.id || selectedMeeting?.id;
                                  handleSetMeetingType(targetId, typeKey);
                                }}
                                className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                                  isCurrent
                                    ? 'bg-white border-indigo-600 shadow-md ring-2 ring-indigo-300 text-slate-900 font-bold'
                                    : 'bg-slate-100/70 border-slate-200/90 hover:bg-white hover:border-indigo-300 text-slate-700 font-semibold'
                                }`}
                              >
                                <span className="shrink-0 flex items-center justify-center">
                                  <MeetingTypeVectorIcon typeId={typeKey} size={17} />
                                </span>
                                <span className="text-xs font-bold leading-snug flex-1">
                                  {typeCfg.label}
                                </span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  </div>

                {/* ── Manual Toggle: Wliczaj do ogólnej frekwencji i certyfikatów ── */}
                <div className="pt-2.5 mt-1 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label htmlFor="toggle-denominator-check" className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-slate-700 hover:text-slate-900">
                    <input
                      id="toggle-denominator-check"
                      name="toggleDenominator"
                      type="checkbox"
                      checked={isMeetingEligibleForDenominator(currentSelectedMeeting || selectedMeeting, customTypes)}
                      onChange={(e) => handleToggleCountsInFrequency(selectedMeeting?.id, e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                    />
                    <span>Wliczaj do ogólnej frekwencji i certyfikatów (mianownik → % obecności)</span>
                  </label>
                  <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border whitespace-nowrap self-start sm:self-auto shrink-0 ${
                    isMeetingEligibleForDenominator(currentSelectedMeeting || selectedMeeting, customTypes)
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border-slate-200'
                  }`}>
                    {isMeetingEligibleForDenominator(currentSelectedMeeting || selectedMeeting, customTypes) ? 'Wliczane (Mianownik)' : 'Wykluczone z mianownika'}
                  </span>
                </div>
              </div>
            </div>

              {/* ── Metadane frekwencji i współorganizacji (dla Władz Uczelni) ── */}
              {(() => {
                const meet = currentSelectedMeeting || selectedMeeting;
                const meetKey = getNormalizedMeetingKey(meet);
                const meta = (meetingMetadataMap && meetingMetadataMap[meetKey]) || {};
                const verifiedMembersCount = meetingsAttendanceCounts.get(meetKey) ?? (meet.attendanceCount ?? (selectedMeetingSavedAttendance?.confirmedCount ?? (selectedMeetingSavedAttendance?.confirmedIndexes?.length || 0)));
                const currentTotal = meta.total_participants !== undefined && meta.total_participants !== null && meta.total_participants > 0
                  ? meta.total_participants
                  : (verifiedMembersCount || '');
                const currentCoOrgs = Array.isArray(meta.co_organizers) ? meta.co_organizers : [];

                return (
                  <div className="bg-slate-50/80 rounded-xl p-3.5 border border-slate-200/90 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Users size={14} className="text-indigo-600" />
                        <span className="text-xs font-bold text-slate-800">Frekwencja z gośćmi & Współorganizatorzy</span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                        Zestawienia WSKZ
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Łączna liczba uczestników (z gośćmi)
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            placeholder={verifiedMembersCount ? `Podpowiedź: ${verifiedMembersCount}` : 'np. 35'}
                            value={currentTotal}
                            onChange={(e) => {
                              const val = e.target.value === '' ? 0 : parseInt(e.target.value, 10);
                              handleUpdateMeetingMetadata({ total_participants: isNaN(val) ? 0 : val });
                            }}
                            className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                          />
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1">
                          Podpowiedź: {verifiedMembersCount} zweryfikowanych członków koła. Wpisz pełną frekwencję (np. z pokoju Google Meet).
                        </p>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Koła współorganizujące (wydarzenie wspólne)
                        </label>
                        <div className="max-h-28 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1.5 space-y-1">
                          {availableCoOrganizers.map(org => {
                            const isSelected = currentCoOrgs.includes(org.orgId);
                            return (
                              <label
                                key={org.orgId}
                                className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] cursor-pointer transition ${
                                  isSelected ? 'bg-indigo-50 font-bold text-indigo-900' : 'hover:bg-slate-50 text-slate-700'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={(e) => {
                                    const next = e.target.checked
                                      ? [...currentCoOrgs, org.orgId]
                                      : currentCoOrgs.filter(id => id !== org.orgId);
                                    handleUpdateMeetingMetadata({ co_organizers: next });
                                  }}
                                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5"
                                />
                                <span className="truncate">{org.shortName || org.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ── Attendance Duration Threshold Regulator ── */}
              <div className="bg-gradient-to-br from-indigo-50/70 to-purple-50/50 rounded-xl p-3.5 border border-indigo-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Timer size={14} className="text-indigo-600" />
                    <span className="text-xs font-bold text-slate-800">Próg zaliczenia obecności</span>
                  </div>
                  <div className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-indigo-200 shadow-2xs font-mono font-bold text-xs text-indigo-900">
                    <span>{minDurationThreshold}</span>
                    <span className="text-[10px] text-indigo-500 font-sans">min</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <input
                      id="min-duration-threshold"
                      name="minDurationThreshold"
                      aria-label="Próg zaliczenia obecności w minutach"
                      type="range"
                      min="1"
                      max="120"
                      step="1"
                      value={minDurationThreshold}
                      onChange={e => handleThresholdChange(e.target.value)}
                      className="w-full h-1.5 bg-indigo-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                  </div>

                  {/* Preset quick buttons */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase mr-1">Szybki wybór:</span>
                    {[10, 15, 20, 30, 45, 60].map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleThresholdChange(m)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer border ${
                          minDurationThreshold === m
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                            : 'bg-white text-slate-600 hover:bg-indigo-50 border-slate-200'
                        }`}
                      >
                        {m} min
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-[10px] text-slate-500 leading-snug">
                  Uczestnicy z czasem &lt; <strong>{minDurationThreshold} min</strong> zostaną oznaczeni jako ⚠️ <em>nieobecni</em> (z możliwością natychmiastowego ręcznego zaliczenia w panelu po prawej).
                </p>
              </div>

              {/* ── Attendance Source & Action ── */}
              <div className="space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Lista z Google Meet / Wklejona lista obecności
                    </span>
                    {(() => {
                      const meet = currentSelectedMeeting || selectedMeeting;
                      const meetKey = getNormalizedMeetingKey(meet);
                      const attendanceCountFromMap = meetingsAttendanceCounts.get(meetKey) ?? (meet?.attendanceCount);
                      const currentSaved = selectedMeetingSavedAttendance;
                      const isCurrentVerified = Boolean(
                        (attendanceCountFromMap !== undefined && attendanceCountFromMap > 0) ||
                        (currentSaved && (
                          (currentSaved.confirmedCount !== undefined && currentSaved.confirmedCount > 0) ||
                          (Array.isArray(currentSaved.confirmedIndexes) && currentSaved.confirmedIndexes.length > 0) ||
                          (Array.isArray(currentSaved.attendees) && currentSaved.attendees.length > 0) ||
                          (Array.isArray(currentSaved) && currentSaved.length > 0)
                        ))
                      );
                      const currentSavedCount = attendanceCountFromMap ?? (currentSaved?.confirmedCount ??
                        (Array.isArray(currentSaved?.attendees)
                          ? currentSaved.attendees.filter(p => isSupervisorAttendee(p) || p.role === 'speaker' || (p.manualApproved !== undefined ? p.manualApproved : (p.isEligible || p.status === 'approved' || p.status === 'Zaliczona'))).length
                          : (currentSaved?.confirmedIndexes?.length ?? (selectedMeeting?.attendees?.length || 0))));

                      if (!isCurrentVerified) return null;
                      return (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs">
                          <CheckCircle2 size={11} className="text-emerald-600" />
                          <span>Zapisano ({currentSavedCount} obecnych)</span>
                        </span>
                      );
                    })()}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {/* Hidden file input for CSV / TXT upload */}
                    <input
                      id="meet-csv-file-input"
                      name="meetCsvFile"
                      aria-label="Wgraj plik obecności z Google Meet (.csv / .txt)"
                      type="file"
                      ref={fileInputRef}
                      accept=".csv,.txt,text/csv,text/plain"
                      onChange={handleFileUpload}
                      className="hidden"
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-50 hover:text-indigo-700 px-2 py-1 rounded-lg transition border border-slate-300 shadow-2xs cursor-pointer"
                      title="Wgraj plik obecności z Google Meet (.csv / .txt) z dysku"
                    >
                      <FileSpreadsheet size={13} strokeWidth={2.2} className="text-emerald-600 shrink-0" />
                      <span>Wgraj plik CSV</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleFetchFromSheet}
                      disabled={fetchingSheet}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 px-2 py-1 rounded-lg transition border border-indigo-200/80 cursor-pointer disabled:opacity-50"
                      title="Wczytaj zapisane obecności dla tego spotkania bezpośrednio z bazy Supabase"
                    >
                      <Download size={12} className={fetchingSheet ? 'animate-spin' : ''} />
                      <span>{fetchingSheet ? 'Wczytywanie…' : 'Wczytaj z bazy'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowClearConfirmModal(true)}
                      disabled={isClearingAttendance || !selectedMeeting}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold border border-rose-300 text-rose-700 bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded-lg transition cursor-pointer disabled:opacity-50"
                      title="Usuwa zapisane obecności dla tego spotkania z bazy danych Supabase"
                    >
                      <Trash2 size={12} className={isClearingAttendance ? 'animate-spin' : ''} />
                      <span>{isClearingAttendance ? 'Usuwanie…' : 'Wyczyść bazę'}</span>
                    </button>
                  </div>
                </div>

                {sheetFeedback && (
                  <div className={`p-2.5 rounded-xl text-xs font-medium flex items-center gap-2 border ${
                    sheetFeedback.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}>
                    {sheetFeedback.ok ? <Check size={14} className="shrink-0 text-emerald-600" /> : <AlertTriangle size={14} className="shrink-0 text-amber-600" />}
                    <span>{sheetFeedback.ok ? sheetFeedback.message : sheetFeedback.error}</span>
                  </div>
                )}

                {/* ── Drag & Drop Interactive Dropzone ── */}
                <div
                  onDragOver={handleDragOver}
                  onDragEnter={handleDragEnter}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`relative rounded-xl transition-all duration-200 ${
                    isDraggingOver
                      ? 'border-2 border-dashed border-indigo-500 bg-indigo-50/80 shadow-md ring-4 ring-indigo-100'
                      : 'border border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  {isDraggingOver && (
                    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-indigo-50/95 rounded-xl pointer-events-none text-indigo-700 backdrop-blur-2xs animate-in fade-in duration-150">
                      <FileSpreadsheet className="w-8 h-8 mb-1 text-indigo-600 animate-bounce" />
                      <span className="text-xs font-bold uppercase tracking-wider text-indigo-950">Upuść plik CSV / TXT tutaj</span>
                      <span className="text-[11px] text-indigo-600 font-medium">Plik z Google Meet zostanie natychmiast załadowany i przetworzony</span>
                    </div>
                  )}

                  <textarea
                    value={rawList}
                    onChange={e => { setRawList(e.target.value); setResults(null); }}
                    rows={4}
                    placeholder="Przeciągnij i upuść plik CSV z Google Meet lub wklej surową listę obecności..."
                    className="w-full text-xs p-3 font-mono resize-none focus:outline-none focus:ring-2 focus:ring-indigo-300 rounded-xl bg-transparent transition"
                  />
                </div>

                {/* Adaptive Action Buttons */}
                {(() => {
                  const currentSaved = selectedMeetingSavedAttendance;
                  const isCurrentVerified = !!(currentSaved && (
                    (currentSaved.confirmedCount !== undefined && currentSaved.confirmedCount > 0) ||
                    (Array.isArray(currentSaved.confirmedIndexes) && currentSaved.confirmedIndexes.length > 0) ||
                    (Array.isArray(currentSaved.attendees) && currentSaved.attendees.length > 0) ||
                    (Array.isArray(currentSaved) && currentSaved.length > 0)
                  ));

                  return (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {/* Przycisk 1: Przetwórz i zweryfikuj listę */}
                        <button
                          type="button"
                          onClick={handleProcessAttendance}
                          className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-xs hover:shadow-md cursor-pointer text-center"
                        >
                          <Play size={13} className="fill-current shrink-0" />
                          <span className="truncate">Przetwórz i zweryfikuj listę</span>
                        </button>

                        {/* Przycisk 2: Powiększ do dużego ekranu */}
                        <button
                          type="button"
                          onClick={() => {
                            if (rawList.trim() && parsedParticipants.length === 0) {
                              handleProcessAttendance();
                            } else {
                              setIsModalOpen(true);
                            }
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 hover:text-indigo-600 border border-slate-200 hover:border-indigo-200 text-xs font-bold transition shadow-2xs hover:shadow-xs cursor-pointer text-center"
                          title="Otwórz pełnoekranowy edytor i weryfikator obecności"
                        >
                          <Maximize2 size={13} className="text-indigo-600 shrink-0" />
                          <span className="truncate">Powiększ do dużego ekranu</span>
                        </button>
                      </div>

                      {isCurrentVerified && rawList.trim() && (
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => setShowResetConfirm(true)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-rose-300 bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 text-[11px] font-semibold transition cursor-pointer"
                            title="Przetwórz surowy tekst od nowa (Reset korekt)"
                          >
                            <RotateCcw size={12} />
                            <span>Resetuj korekty i przetwórz od nowa</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
            </>
          )}
        </div>

        {/* ── Right Column: Attendance List Sidebar (280px - 320px) ── */}
        <div className="w-full lg:w-[285px] xl:w-[315px] shrink-0 space-y-3 lg:sticky lg:top-20">
          {!selectedMeeting ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 md:p-8 text-center text-slate-400 text-xs shadow-sm">
              <Users size={28} className="mx-auto mb-2 text-slate-300" />
              <p className="font-semibold text-slate-600">Lista obecności</p>
              <p className="mt-1 text-[11px]">Wybierz spotkanie, aby podejrzeć listę uczestników.</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3 shadow-sm">
              {/* Sidebar Header */}
              <div className="flex items-center justify-between gap-1 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Users size={14} className="text-indigo-600 shrink-0" />
                  <h3 className="text-xs font-bold text-slate-800 truncate">Lista obecności</h3>
                </div>
                <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                  {parsedParticipants.length} os.
                </span>
              </div>

              {/* Status Breakdown Badges */}
              {parsedParticipants.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap text-[10px] font-bold">
                  <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    <MeetingTypeVectorIcon typeId="mandatory" size={10} />
                    <span>{approvedParticipantsCount}</span>
                  </span>
                  {rejectedParticipantsCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full" title={`Czas < ${minDurationThreshold} min`}>
                      <AlertTriangle size={10} strokeWidth={2.2} />
                      <span>{rejectedParticipantsCount} za krótko</span>
                    </span>
                  )}
                  {unmatchedParticipantsCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full" title="Nierozpoznany student w bazie">
                      <AlertTriangle size={10} strokeWidth={2.2} />
                      <span>{unmatchedParticipantsCount} nieznanych</span>
                    </span>
                  )}
                </div>
              )}

              {/* Filter search if list is long */}
              {parsedParticipants.length > 5 && (
                <div className="relative">
                  <Search size={12} className="absolute left-2.5 top-2 text-slate-400" />
                  <input
                    type="text"
                    value={attendeeSearchQuery}
                    onChange={(e) => setAttendeeSearchQuery(e.target.value)}
                    placeholder="Szukaj uczestnika..."
                    className="w-full text-[11px] bg-slate-50 border border-slate-200 rounded-lg pl-7 pr-2.5 py-1 text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-300"
                  />
                  {attendeeSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setAttendeeSearchQuery('')}
                      className="absolute right-2 top-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
              )}

              {/* Numbered Participants List */}
              {parsedParticipants.length === 0 ? (
                <div className="py-8 px-3 text-center text-slate-400 text-xs">
                  <Clock size={24} className="mx-auto mb-1.5 text-slate-300" />
                  <p className="font-medium text-slate-600 text-xs">Brak wczytanych obecności</p>
                  <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                    Wklej listę z Google Meet w środkowym panelu lub kliknij &bdquo;Wczytaj z bazy&rdquo;.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[calc(100vh-280px)] md:max-h-[calc(100dvh-260px)] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-indigo-200">
                  {filteredParticipants.map((p, idx) => {
                    const isApproved = p.manualApproved;
                    const isSpeaker = p.role === 'speaker' || p.role === 'prelegent' || p.rola === 'speaker' || p.rola === 'prelegent' || p.isSpeaker || String(p.rawName || '').includes('[SPEAKER]') || String(p.name || '').includes('[SPEAKER]');
                    const isSup = !isSpeaker && isSupervisorAttendee(p);
                    const isGuest = !isSpeaker && !isSup && (p.isGuest || p.role === 'guest' || p.rola === 'guest');
                    const isShortTime = !isSpeaker && !isSup && !isGuest && p.durationMinutes < minDurationThreshold;
                    const candidateRaw = p.member
                      ? (p.member.fullName || `${p.member.firstName || ''} ${p.member.lastName || ''}`.trim())
                      : (p.fullName || p.name || p.rawName || '');
                    const rawDisplayName = (!candidateRaw || candidateRaw === '[object Object]')
                      ? (p.nrIndeksu || p.index || 'Uczestnik')
                      : candidateRaw;
                    const memberName = String(rawDisplayName)
                      .replace(/^\[SPEAKER\]:\s*/i, '')
                      .replace(/^\[PRELEGENT\]:\s*/i, '')
                      .replace(/^\[GOŚĆ\]:\s*/i, '')
                      .replace(/^\[GOSC\]:\s*/i, '')
                      .replace(/^\[OPIEKUN\]:\s*/i, '')
                      .replace(/^\[CZŁONEK KOŁA\]:\s*/i, '')
                      .replace(/^\[CZLONEK KOLA\]:\s*/i, '')
                      .replace(/^Indeks:\s*/i, '')
                      .replace(/^Nr:\s*/i, '')
                      .trim() || String(p.nrIndeksu || p.index || 'Uczestnik');

                    return (
                      <div
                        key={p.id || `row-${idx}`}
                        className={`p-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-all ${
                          isApproved
                            ? 'bg-white border-slate-200/80 hover:border-indigo-200'
                            : 'bg-rose-50/40 border-rose-200/80 hover:bg-rose-50/70'
                        }`}
                      >
                        {/* Number + Name + Subtext */}
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <span className="text-[10px] font-mono font-bold text-slate-400 w-5 text-right shrink-0">
                            {idx + 1}.
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-slate-800 text-[11px] truncate leading-tight" title={String(memberName)}>
                              {String(memberName)}
                            </p>
                            <div className="flex items-center gap-1 text-[10px] text-slate-400 font-mono mt-0.5">
                              {(() => {
                                if (isSpeaker) {
                                  return <span className="text-purple-700 bg-purple-100 border border-purple-300 font-sans font-bold px-1.5 py-0.5 rounded text-[10px]">Prelegent</span>;
                                }
                                if (isSup) {
                                  return <span className="text-indigo-700 bg-indigo-100 border border-indigo-300 font-sans font-bold px-1.5 py-0.5 rounded text-[10px]">Opiekun Koła</span>;
                                }

                                const studentIndex = p.member?.index || p.nrIndeksu || p.index;
                                const isFormer = isFormerMemberRecord(p.member) || p.isCustomHistorical;

                                const cleanIndex = String(studentIndex || '')
                                  .replace(/^\[SPEAKER\]:\s*/i, '')
                                  .replace(/^\[GOŚĆ\]:\s*/i, '')
                                  .replace(/^\[GOSC\]:\s*/i, '')
                                  .replace(/^\[OPIEKUN\]:\s*/i, '')
                                  .replace(/^\[CZŁONEK KOŁA\]:\s*/i, '')
                                  .replace(/^Indeks:\s*/i, '')
                                  .replace(/^Nr:\s*/i, '')
                                  .trim();

                                if (cleanIndex && !cleanIndex.includes('[') && !cleanIndex.toLowerCase().includes('opiekun') && !cleanIndex.toLowerCase().includes('speaker')) {
                                  return (
                                    <span className="flex items-center gap-1">
                                      <span>Nr: {String(cleanIndex)}</span>
                                      {isFormer && (
                                        <span className="text-slate-600 bg-slate-100 border border-slate-300 font-sans font-semibold px-1 py-0.2 text-[9px] rounded">
                                          Były członek
                                        </span>
                                      )}
                                    </span>
                                  );
                                }
                                if (isGuest) {
                                  return <span className="text-amber-700 bg-amber-100 border border-amber-300 font-sans font-medium px-1.5 py-0.5 rounded text-[10px]">Gość</span>;
                                }
                                return <span className="text-amber-600 font-sans">Gość</span>;
                              })()}
                              <span>·</span>
                              <span className={isShortTime ? 'text-rose-600 font-bold' : 'text-slate-500'}>
                                {String(p.durationStr || `${p.durationMinutes || 0}m`)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Status icon + Manual toggle */}
                        <div className="flex items-center gap-1 shrink-0">
                          {isApproved ? (
                            <span title="Zaliczona obecność" className="text-emerald-600">
                              <CheckCircle2 size={13} />
                            </span>
                          ) : (
                            <span title={`Czas (${p.durationMinutes} min) poniżej progu (${minDurationThreshold} min)`} className="text-rose-500">
                              <AlertTriangle size={13} />
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleToggleManualApproval(p.id)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition cursor-pointer ${
                              isApproved
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                            }`}
                            title="Przełącz zaliczenie obecności (Tak / Nie)"
                          >
                            {isApproved ? 'Tak' : 'Nie'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Action Buttons in Right Column */}
              {parsedParticipants.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <button
                    type="button"
                    onClick={handleSaveSidebarAttendance}
                    disabled={isSavingAttendance}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition shadow-sm cursor-pointer"
                  >
                    {isSavingAttendance ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                    <span>{isSavingAttendance ? 'Zapisywanie...' : `Zapisz (${approvedParticipantsCount}) w Supabase`}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsModalOpen(true)}
                    className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-indigo-600 text-[11px] font-semibold transition cursor-pointer"
                  >
                    <span>⛶ Pełny edytor (modal)</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        </div>
      </div>

      {/* ── Mobile Attendance Modal (< 1024px Quick Mobile Check-off Panel) ── */}
      {isMobileAttendanceModalOpen && selectedMeeting && (
        <Modal
          isOpen={isMobileAttendanceModalOpen}
          onClose={() => setIsMobileAttendanceModalOpen(false)}
          maxWidth="sm:max-w-xl"
          height="h-[95dvh] sm:h-[88dvh]"
          header={
            <div className="px-4 py-3 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between border-b border-indigo-900/50 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/30 text-indigo-300 font-mono text-xs font-bold border border-indigo-400/30 shrink-0">
                  {formatMeetingCode(currentSelectedMeeting || selectedMeeting)}
                </span>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-white truncate" title={currentSelectedMeeting?.title || selectedMeeting.title}>
                    {currentSelectedMeeting?.title || selectedMeeting.title || 'Lista obecności'}
                  </h3>
                  <p className="text-[10px] text-slate-300 font-mono mt-0.5 truncate">
                    {formatMeetingCardDate(selectedMeeting.date || selectedMeeting.startDate, selectedMeeting.time, selectedMeeting.formattedDate)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileAttendanceModalOpen(false);
                    setIsModalOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-semibold flex items-center gap-1 transition cursor-pointer"
                  title="Pełny edytor (wklejanie z Meet / CSV)"
                >
                  <FileSpreadsheet size={12} className="text-emerald-300" />
                  <span className="hidden xs:inline">Pełny edytor</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileAttendanceModalOpen(false)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
                  aria-label="Zamknij"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          }
          bodyClassName="p-0 flex flex-col flex-1 min-h-0 bg-slate-50"
          footerClassName="px-3 py-2.5 justify-between"
          footer={
            <div className="w-full flex items-center justify-between gap-2">
              <div className="whitespace-nowrap text-xs font-medium text-slate-600">
                <span>Zaznaczono: </span>
                <span className="text-emerald-700 font-mono font-bold">{approvedParticipantsCount}/{parsedParticipants.length}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMobileAttendanceModalOpen(false)}
                  className="h-9 px-3.5 text-sm font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer flex items-center justify-center"
                >
                  Zamknij
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await handleSaveSidebarAttendance();
                    setIsMobileAttendanceModalOpen(false);
                  }}
                  disabled={isSavingAttendance || parsedParticipants.length === 0}
                  className="h-9 px-3.5 text-sm font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white transition shadow-sm flex items-center justify-center cursor-pointer"
                >
                  {isSavingAttendance ? <Loader2 size={14} className="animate-spin" /> : <span>Zapisz</span>}
                </button>
              </div>
            </div>
          }
        >
          {/* Pinned Search and Actions Header */}
          <div className="shrink-0 bg-white p-3 border-b border-slate-200 space-y-2">
            {/* Ukryty input do importu CSV na telefonie */}
            <input
              type="file"
              ref={mobileCsvInputRef}
              accept=".csv,.txt,text/csv,text/plain"
              onChange={handleMobileCsvUpload}
              className="hidden"
            />

            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  ref={mobileSearchInputRef}
                  type="text"
                  value={attendeeSearchQuery}
                  onChange={(e) => setAttendeeSearchQuery(e.target.value)}
                  placeholder="Szukaj po nazwisku lub numerze indeksu..."
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-8 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
                {attendeeSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setAttendeeSearchQuery('')}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (attendeeSearchQuery.trim()) {
                    if (memberSuggestions.length > 0) {
                      handleAddMemberToAttendance(memberSuggestions[0]);
                    } else {
                      handleAddMemberToAttendance(attendeeSearchQuery.trim(), true);
                    }
                  } else {
                    mobileSearchInputRef.current?.focus();
                  }
                }}
                className="h-8.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs transition cursor-pointer shrink-0 active:scale-95"
                title="Dopisz osobę do listy obecności"
              >
                <Plus size={14} className="stroke-[2.5]" />
                <span>Dodaj</span>
              </button>
            </div>

            {/* Podpowiedzi z bazy członków SKN po wpisaniu w wyszukiwarkę */}
            {memberSuggestions.length > 0 && (
              <div className="bg-indigo-50/90 border border-indigo-200 rounded-xl p-2 space-y-1.5 shadow-xs animate-in fade-in duration-100">
                <p className="text-[10px] font-bold text-indigo-900 uppercase tracking-wide flex items-center gap-1">
                  <UserPlus size={12} className="text-indigo-600" />
                  Dopisz z bazy członków koła ({memberSuggestions.length}):
                </p>
                <div className="flex flex-col gap-1 max-h-36 overflow-y-auto">
                  {memberSuggestions.map(m => (
                    <button
                      key={m.id || m.index || m.email}
                      type="button"
                      onClick={() => handleAddMemberToAttendance(m)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-100/70 border border-indigo-100 flex items-center justify-between gap-2 text-xs transition cursor-pointer active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-800">{m.fullName || `${m.firstName} ${m.lastName}`}</span>
                        {(m.index || m.nrIndeksu) && (
                          <span className="text-[11px] text-indigo-600 font-mono ml-2">nr: {m.index || m.nrIndeksu}</span>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Plus size={11} /> Dodaj
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Pasek akcji na mobile: Wczytaj CSV oraz Pobierz z bazy Supabase */}
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 text-xs scrollbar-none">
              <button
                type="button"
                onClick={() => mobileCsvInputRef.current?.click()}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold flex items-center gap-1.5 border border-emerald-200 cursor-pointer transition active:scale-95 shadow-2xs"
                title="Wgraj plik CSV z pobranych plików telefonu"
              >
                <FileSpreadsheet size={14} className="text-emerald-600" />
                <span>Wczytaj CSV</span>
              </button>
              <button
                type="button"
                onClick={handleFetchFromSheet}
                disabled={fetchingSheet}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold flex items-center gap-1.5 border border-slate-200 disabled:opacity-50 cursor-pointer transition active:scale-95"
                title="Wczytaj zapisane obecności z bazy Supabase"
              >
                <Download size={13} className={fetchingSheet ? 'animate-spin' : ''} />
                <span>{fetchingSheet ? 'Pobieranie…' : 'Z bazy Supabase'}</span>
              </button>
            </div>
          </div>

          {/* Scrollable Attendees List */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-3 space-y-2">
            {parsedParticipants.length === 0 ? (
              <div className="p-6 text-center bg-white rounded-2xl border border-slate-200 space-y-4 my-2">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto shadow-2xs">
                  <Users size={24} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Brak wczytanych obecności</h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                    Wybierz najwygodniejszy sposób uzupełnienia obecności dla tego spotkania na smartfonie:
                  </p>
                </div>
                <div className="space-y-2 max-w-xs mx-auto pt-1">
                  <button
                    type="button"
                    onClick={() => mobileCsvInputRef.current?.click()}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer transition active:scale-95"
                  >
                    <FileSpreadsheet size={16} />
                    <span>Wczytaj plik CSV z telefonu</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => mobileSearchInputRef.current?.focus()}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-semibold text-xs flex items-center justify-center gap-2 border border-indigo-200 cursor-pointer transition active:scale-95"
                  >
                    <Search size={15} className="text-indigo-600" />
                    <span>Szukaj i dopisz z bazy członków</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFetchFromSheet}
                    disabled={fetchingSheet}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center justify-center gap-2 border border-slate-200 cursor-pointer transition active:scale-95"
                  >
                    <Download size={15} className={fetchingSheet ? 'animate-spin' : ''} />
                    <span>Wczytaj obecności z bazy Supabase</span>
                  </button>
                </div>
              </div>
            ) : filteredParticipants.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-xs bg-white rounded-2xl border border-slate-200 space-y-3">
                <Search size={24} className="mx-auto text-slate-300" />
                <div>
                  <p className="font-semibold text-slate-700">Brak osoby na liście tego spotkania</p>
                  <p className="mt-0.5 text-slate-400">Nie znaleziono &bdquo;{attendeeSearchQuery}&rdquo; wśród obecnych.</p>
                </div>
                {attendeeSearchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      if (memberSuggestions.length > 0) {
                        handleAddMemberToAttendance(memberSuggestions[0]);
                      } else {
                        handleAddMemberToAttendance(attendeeSearchQuery.trim(), true);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition active:scale-95"
                  >
                    <Plus size={14} />
                    <span>Dopisz &bdquo;{attendeeSearchQuery}&rdquo; do spotkania</span>
                  </button>
                )}
              </div>
            ) : (
              filteredParticipants.map((p, idx) => {
                const isApproved = p.manualApproved;
                const isSpeaker = p.role === 'speaker' || p.role === 'prelegent' || p.rola === 'speaker' || p.rola === 'prelegent' || p.isSpeaker || String(p.rawName || '').includes('[SPEAKER]');
                const isSup = !isSpeaker && isSupervisorAttendee(p);
                const isGuest = !isSpeaker && !isSup && (p.isGuest || p.role === 'guest' || p.rola === 'guest');
                const studentIndex = p.member?.index || p.nrIndeksu || p.index;
                const memberName = p.member?.fullName || p.fullName || p.rawName || p.name || 'Uczestnik';

                return (
                  <div
                    key={p.id || `mob-part-${idx}`}
                    onClick={() => handleToggleManualApproval(p.id)}
                    className={`min-h-[44px] p-3 rounded-xl border text-xs flex items-center justify-between gap-3 transition-all cursor-pointer select-none active:scale-[0.99] ${
                      isApproved
                        ? 'bg-emerald-50/80 border-emerald-300 shadow-2xs ring-1 ring-emerald-200'
                        : 'bg-white border-slate-200/90 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="text-[11px] font-mono font-bold text-slate-400 w-5 text-right shrink-0">
                        {idx + 1}.
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`font-semibold text-xs truncate leading-snug ${isApproved ? 'text-emerald-950 font-bold' : 'text-slate-900'}`}>
                          {String(memberName)}
                        </p>
                        <div className="flex items-center gap-1.5 text-[10.5px] text-slate-500 font-mono mt-0.5">
                          {studentIndex && !studentIndex.includes('[') && (
                            <span className="text-slate-600 font-medium">Nr: {studentIndex}</span>
                          )}
                          {isSup && <span className="text-indigo-700 bg-indigo-100 font-bold px-1.5 py-0.2 rounded text-[9.5px]">Opiekun</span>}
                          {isSpeaker && <span className="text-amber-700 bg-amber-100 font-bold px-1.5 py-0.2 rounded text-[9.5px]">Prelegent</span>}
                          {isGuest && <span className="text-purple-700 bg-purple-100 font-medium px-1.5 py-0.2 rounded text-[9.5px]">Gość</span>}
                          {p.durationStr && <span>· {p.durationStr}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleManualApproval(p.id);
                        }}
                        className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                          isApproved
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {isApproved ? <Check size={14} className="stroke-[3]" /> : null}
                        <span>{isApproved ? 'Obecny' : 'Nieobecny'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Modal>
      )}

      {/* ── Fullscreen Attendance Verification Modal ── */}
      {isModalOpen && selectedMeeting && (
        <AttendanceModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        meeting={selectedMeeting || currentSelectedMeeting || activeMeetings[0] || { id: 'M01', code: 'M01', title: 'Spotkanie', date: new Date().toISOString().slice(0, 10) }}
        members={members}
        participants={parsedParticipants}
        initialRawText={rawList}
        onRawTextChange={setRawList}
        minDurationThreshold={minDurationThreshold}
        onThresholdChange={handleThresholdChange}
        onSaveAttendance={(meetingId, confirmedIndexes, updatedParticipants, payload) => {
          const activeOrgId = currentOrg?.id || 'skn_seksuologii';
          const targetMeeting = (selectedMeeting && (selectedMeeting.id === meetingId || selectedMeeting.date === meetingId || selectedMeeting.code === meetingId) ? selectedMeeting : null) ||
            meetings.find(m => m.id === meetingId || m.date === meetingId || m.code === meetingId) ||
            selectedMeeting;
          const finalPayload = {
            organization_id: activeOrgId,
            orgName: currentOrg?.name || '',
            orgTag: currentOrg?.tag || '',
            ...(payload || {
              meetingId: targetMeeting?.id || targetMeeting?.date || meetingId,
              meetingDate: targetMeeting?.date,
              attendees: updatedParticipants,
              allVerifiedList: updatedParticipants,
              participantRecords: updatedParticipants,
              confirmedIndexes: confirmedIndexes,
              confirmedCount: confirmedIndexes.length,
              savedAt: new Date().toISOString(),
            }),
          };

          const keys = getMeetingAttendanceStorageKeys(activeOrgId, targetMeeting || { id: meetingId });

          keys.forEach(k => {
            try {
              localStorage.setItem(k, JSON.stringify(finalPayload));
            } catch {}
          });

          if (typeof window !== 'undefined' && window.localStorage && Array.isArray(updatedParticipants)) {
            const approvedForPreview = updatedParticipants.filter(p => p.manualApproved !== false);
            const preview = approvedForPreview.map(p => {
              const displayName = p.fullName || p.rawName || p.name || p.member?.fullName || p.nrIndeksu || p.index || 'Uczestnik';
              return `${displayName}\t${p.joinTime || '18:00'}\t${p.durationStr || `${p.durationMinutes || 60} min`}`;
            }).join('\n');
            const mListId = targetMeeting?.id || targetMeeting?.code || meetingId;
            try {
              if (mListId) localStorage.setItem(getStorageKey(`meeting_${mListId}_list`), preview);
              if (targetMeeting?.code) localStorage.setItem(getStorageKey(`meeting_${targetMeeting.code}_list`), preview);
            } catch {}
            setRawList(preview);
          }

          // Automatyczna synchronizacja metadanych frekwencji do Supabase (meeting_metadata)
          const meetKey = getNormalizedMeetingKey(targetMeeting || { id: meetingId });
          const currentMeta = (meetingMetadataMap && meetingMetadataMap[meetKey]) || {};
          const confirmedCount = Array.isArray(confirmedIndexes) ? confirmedIndexes.length : (Array.isArray(updatedParticipants) ? updatedParticipants.length : 0);
          const totalHeadcount = currentMeta.total_participants && Number(currentMeta.total_participants) > confirmedCount
            ? Number(currentMeta.total_participants)
            : confirmedCount;
          // Jawnie wybrany charakter spotkania ma pierwszeństwo nad autodetekcją (nie nadpisujemy typu przy zapisie listy obecności)
          const currentMeetingType =
            (targetMeeting?.id && customTypes?.[targetMeeting.id]) ||
            (targetMeeting?.code && customTypes?.[targetMeeting.code]) ||
            currentMeta.meeting_type ||
            targetMeeting?.meetingType ||
            targetMeeting?.type ||
            getMeetingType(targetMeeting || { id: meetingId }, customTypes) ||
            'mandatory';

          saveMeetingMetadataToSupabase({
            organization_id: activeOrgId,
            meeting_key: meetKey,
            title: targetMeeting?.title || currentMeta.title || '',
            meeting_date: targetMeeting?.date || currentMeta.meeting_date || null,
            meeting_type: currentMeetingType,
            total_participants: totalHeadcount,
            co_organizers: currentMeta.co_organizers || [],
            custom_payload: {
            ...(currentMeta.custom_payload || {}),
            ...(targetMeeting?.isCustom ? { isCustom: true } : {}),
            ...(targetMeeting?.endDate ? { endDate: targetMeeting.endDate } : {}),
            ...(targetMeeting?.daysCount ? { daysCount: targetMeeting.daysCount } : {}),
            ...(targetMeeting?.eventMode ? { eventMode: targetMeeting.eventMode } : {}),
          }
          }).then(savedMeta => {
            if (savedMeta) {
              setMeetingMetadataMap(prev => ({
                ...prev,
                [meetKey]: savedMeta,
                ...(targetMeeting?.code ? { [targetMeeting.code]: savedMeta } : {}),
                ...(targetMeeting?.id ? { [targetMeeting.id]: savedMeta } : {}),
              }));
            }
          }).catch(err => console.warn('Błąd zapisu meeting_metadata:', err));

          setParsedParticipants(updatedParticipants);
          setCustomMeetings(prev => prev.map(m => (m.id === meetingId || m.code === meetingId || m.date === meetingId) ? { ...m, isNewlyCreated: false } : m));
          onMarkAttendance(meetingId, confirmedIndexes, finalPayload);
          // Bump version to force sidebar cards to reflect new count immediately
          setLocalStorageVersion(v => v + 1);
          if (selectedMeeting && (selectedMeeting.id === meetingId || selectedMeeting.date === meetingId || selectedMeeting.code === meetingId)) {
            setSelectedMeeting(prev => ({
              ...prev,
              isNewlyCreated: false,
              attendees: confirmedIndexes,
              participantRecords: updatedParticipants,
            }));
          }
        }}
        />
      )}

      {/* ── Reset Reprocess Confirmation Modal ── */}
      <Modal
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        title="Nadpisanie zweryfikowanej listy"
        subtitle={selectedMeeting?.title}
        icon={
          <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 text-amber-600">
            <AlertTriangle size={22} />
          </div>
        }
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowResetConfirm(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="button"
              onClick={() => {
                setShowResetConfirm(false);
                handleProcessAttendance();
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-sm cursor-pointer"
            >
              Tak, przetwórz od nowa
            </button>
          </>
        }
      >
        <p className="text-xs text-slate-600 leading-relaxed bg-amber-50/70 p-3 rounded-xl border border-amber-200">
          ⚠️ <strong>Uwaga:</strong> Lista obecności dla tego spotkania została już zweryfikowana i zapisana. Czy na pewno chcesz wczytać surowy tekst od nowa? Spowoduje to utratę wprowadzonych ręcznych dopasowań i ról.
        </p>
      </Modal>

      {/* ── Meeting Protocol / Minutes Modal ── */}
      <Modal
        isOpen={isProtocolModalOpen && !!selectedMeeting}
        onClose={() => setIsProtocolModalOpen(false)}
        closeOnBackdrop={false}
        maxWidth="max-w-4xl"
        height="h-[95dvh] sm:h-[88dvh]"
        header={
          <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-400/30 flex items-center justify-center">
                <FileSpreadsheet size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold tracking-tight">Protokół Posiedzenia Koła Naukowego</h3>
                <p className="text-[11px] text-slate-400">Oficjalna dokumentacja formalno-merytoryczna spotkania</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsProtocolModalOpen(false)}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        }
        footerClassName="bg-slate-50 border-t border-slate-200 p-3 sm:px-6 sm:py-4 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3"
        footer={
          <>
            <button
              type="button"
              onClick={handleSaveProtocolToDocsRepo}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-300 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer min-h-[38px] sm:min-h-0"
              title="Dodaje protokół jako oficjalny dokument do Repozytorium Dokumentów i Rejestru Uchwał"
            >
              <FolderPlus className="w-5 h-5 shrink-0" size={20} />
              <span className="sm:hidden">Zapisz w Dzienniku</span>
              <span className="hidden sm:inline">Zapisz w Dzienniku Dokumentów Koła</span>
            </button>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={handleSaveProtocol}
                className="flex-1 sm:flex-none justify-center px-3.5 sm:px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-2 transition cursor-pointer min-h-[38px] sm:min-h-0"
              >
                <Save className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" size={18} />
                <span className="sm:hidden">Zapisz</span>
                <span className="hidden sm:inline">Zapisz zmiany</span>
              </button>

              <button
                type="button"
                onClick={handlePrintProtocol}
                className="flex-1 sm:flex-none justify-center px-3.5 sm:px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition cursor-pointer min-h-[38px] sm:min-h-0"
              >
                <Printer className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" size={18} />
                <span className="sm:hidden">Drukuj</span>
                <span className="hidden sm:inline">Drukuj Protokół (PDF)</span>
              </button>

              <button
                type="button"
                onClick={() => setIsProtocolModalOpen(false)}
                className="w-full sm:w-auto justify-center px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer min-h-[38px] sm:min-h-0"
              >
                Zamknij
              </button>
            </div>
          </>
        }
      >
              {protocolSaveStatus && (
                <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-800 font-semibold flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0 w-5 h-5" />
                  <span>{protocolSaveStatus}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="protocol-number-input" className="text-[11px] font-bold text-slate-700 block mb-1">Sygnatura / Nr Protokołu:</label>
                  <input
                    id="protocol-number-input"
                    name="protocolNumber"
                    type="text"
                    value={protocolForm.protocolNumber}
                    onChange={e => setProtocolForm({ ...protocolForm, protocolNumber: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-indigo-950 focus:outline-none focus:border-indigo-500 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="protocol-date-input" className="text-[11px] font-bold text-slate-700 block mb-1">Data:</label>
                  <input
                    id="protocol-date-input"
                    name="protocolDate"
                    type="text"
                    value={protocolForm.date}
                    onChange={e => setProtocolForm({ ...protocolForm, date: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:outline-none focus:border-indigo-500 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="protocol-time-input" className="text-[11px] font-bold text-slate-700 block mb-1">Godziny / Czas trwania:</label>
                  <input
                    id="protocol-time-input"
                    name="protocolTime"
                    type="text"
                    value={protocolForm.time}
                    onChange={e => setProtocolForm({ ...protocolForm, time: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-500 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="protocol-title-input" className="text-[11px] font-bold text-slate-700 block mb-1">Tytuł spotkania / referatu:</label>
                  <input
                    id="protocol-title-input"
                    name="protocolTitle"
                    type="text"
                    value={protocolForm.title}
                    onChange={e => setProtocolForm({ ...protocolForm, title: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:outline-none focus:border-indigo-500 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="protocol-speaker-input" className="text-[11px] font-bold text-slate-700 block mb-1">Prelegent / Prowadzący:</label>
                  <input
                    id="protocol-speaker-input"
                    name="protocolSpeaker"
                    type="text"
                    value={protocolForm.speaker}
                    onChange={e => setProtocolForm({ ...protocolForm, speaker: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-500 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="protocol-location-input" className="text-[11px] font-bold text-slate-700 block mb-1">Miejsce / Platforma:</label>
                  <input
                    id="protocol-location-input"
                    name="protocolLocation"
                    type="text"
                    value={protocolForm.location}
                    onChange={e => setProtocolForm({ ...protocolForm, location: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-500 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="protocol-attendees-count-input" className="text-[11px] font-bold text-slate-700 block mb-1">Liczba obecnych:</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setProtocolForm({ ...protocolForm, attendeesCount: Math.max(0, (protocolForm.attendeesCount || 0) - 1) })}
                      aria-label="Zmniejsz liczbę obecnych"
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                    >
                      <Minus size={13} />
                    </button>
                    <input
                      id="protocol-attendees-count-input"
                      name="protocolAttendeesCount"
                      aria-label="Liczba obecnych w protokole"
                      type="number"
                      value={protocolForm.attendeesCount}
                      onChange={e => setProtocolForm({ ...protocolForm, attendeesCount: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                      className="w-full text-center p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono text-emerald-800 focus:outline-none focus:border-indigo-500 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setProtocolForm({ ...protocolForm, attendeesCount: (protocolForm.attendeesCount || 0) + 1 })}
                      aria-label="Zwiększ liczbę obecnych"
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="protocol-recorder-input" className="text-[11px] font-bold text-slate-700 block mb-1">Protokolant:</label>
                  <input
                    id="protocol-recorder-input"
                    name="protocolRecorder"
                    type="text"
                    value={protocolForm.recorder}
                    onChange={e => setProtocolForm({ ...protocolForm, recorder: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-500 text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="protocol-agenda-textarea" className="text-[11px] font-bold text-slate-700 block mb-1">
                  1. Cel spotkania / Porządek obrad:
                </label>
                <textarea
                  id="protocol-agenda-textarea"
                  name="protocolAgenda"
                  rows={5}
                  value={protocolForm.agenda}
                  onChange={e => setProtocolForm({ ...protocolForm, agenda: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-500 font-sans leading-relaxed text-xs resize-y min-h-[115px]"
                />
              </div>

              <div>
                <label htmlFor="protocol-content-textarea" className="text-[11px] font-bold text-slate-700 block mb-1">
                  2. Przebieg posiedzenia, streszczenie prelekcji i dyskusja:
                </label>
                <textarea
                  id="protocol-content-textarea"
                  name="protocolContent"
                  rows={8}
                  value={protocolForm.content}
                  onChange={e => setProtocolForm({ ...protocolForm, content: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-500 font-sans leading-relaxed text-xs resize-y min-h-[185px]"
                />
              </div>

              <div>
                <label htmlFor="protocol-conclusions-textarea" className="text-[11px] font-bold text-slate-700 block mb-1">
                  3. Ustalenia końcowe / Zadania i wnioski:
                </label>
                <textarea
                  id="protocol-conclusions-textarea"
                  name="protocolConclusions"
                  rows={4}
                  value={protocolForm.conclusions}
                  onChange={e => setProtocolForm({ ...protocolForm, conclusions: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-500 font-sans leading-relaxed text-xs resize-y min-h-[95px]"
                />
              </div>

              {/* Include attendees toggle */}
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                <label htmlFor="protocol-include-attendees-checkbox" className="flex items-center justify-between w-full cursor-pointer">
                  <div>
                    <span className="font-bold text-slate-800 block">Dołącz imienną listę obecnych do protokołu</span>
                    <span className="text-[11px] text-slate-500">
                      Załącznik zawiera listę zweryfikowanych uczestników ({protocolForm.attendees?.length || 0} osób).
                    </span>
                  </div>
                  <input
                    id="protocol-include-attendees-checkbox"
                    name="protocolIncludeAttendees"
                    type="checkbox"
                    checked={protocolForm.includeAttendeesList}
                    onChange={e => setProtocolForm({ ...protocolForm, includeAttendeesList: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded cursor-pointer shrink-0"
                  />
                </label>
              </div>
      </Modal>

      {/* ── Modal: ➕ Dodaj nowe spotkanie ───────────────────────────────── */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setMeetingToEdit(null);
        }}
        title={meetingToEdit ? 'Edytuj spotkanie / wydarzenie' : 'Dodaj nowe spotkanie'}
        subtitle={meetingToEdit ? 'Edycja parametrów i szczegółów wybranego wydarzenia' : 'Ręczne utworzenie spotkania w harmonogramie Koła'}
        icon={
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            {meetingToEdit ? <Edit3 size={18} /> : <Plus size={18} />}
          </div>
        }
        maxWidth="sm:max-w-xl"
        onSubmit={handleSaveNewMeeting}
        bodyClassName="p-4 sm:p-6 space-y-4 pb-8"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setIsAddModalOpen(false);
                setMeetingToEdit(null);
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={isSavingNewMeeting}
              className={`px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 shadow-sm transition cursor-pointer flex items-center gap-1.5 ${isSavingNewMeeting ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              {isSavingNewMeeting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Zapisywanie w Supabase...</span>
                </>
              ) : (
                <>
                  {meetingToEdit ? <Save size={14} /> : <Plus size={14} />}
                  <span>{meetingToEdit ? 'Zapisz zmiany w spotkaniu' : 'Dodaj spotkanie'}</span>
                </>
              )}
            </button>
          </>
        }
      >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-3">
                  <label htmlFor="new-meeting-code-input" className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Kod spotkania
                  </label>
                  <input
                    id="new-meeting-code-input"
                    name="newMeetingCode"
                    type="text"
                    value={newMeetingForm.code}
                    onChange={(e) => setNewMeetingForm(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                    className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="np. M22"
                    required
                  />
                </div>

                <div className="sm:col-span-4">
                  <label htmlFor="new-meeting-start-date-input" className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Data rozpoczęcia
                  </label>
                  <input
                    id="new-meeting-start-date-input"
                    name="newMeetingStartDate"
                    type="date"
                    value={newMeetingForm.startDate || newMeetingForm.date}
                    onChange={(e) => setNewMeetingForm(prev => ({ ...prev, startDate: e.target.value, date: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    required
                  />
                </div>

                <div className="sm:col-span-5">
                  <label htmlFor="new-meeting-end-date-input" className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Data zakończenia (opcjonalnie)
                  </label>
                  <input
                    id="new-meeting-end-date-input"
                    name="newMeetingEndDate"
                    type="date"
                    value={newMeetingForm.endDate || ''}
                    onChange={(e) => setNewMeetingForm(prev => ({ ...prev, endDate: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    placeholder="YYYY-MM-DD"
                  />
                </div>
              </div>

              {/* ── Badgik trwania wydarzenia wielodniowego ── */}
              {computedNewMeetingDays > 1 && (
                <div className="p-2.5 bg-indigo-50/90 border border-indigo-200 rounded-xl text-xs font-bold text-indigo-950 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Sparkles size={14} className="text-indigo-600" />
                    <span>Wydarzenie wielodniowe:</span>
                  </span>
                  <span className="font-mono bg-white px-2.5 py-0.5 rounded-lg border border-indigo-200 text-indigo-700 shadow-2xs">
                    ⏱️ Czas trwania: {computedNewMeetingDays} dni
                  </span>
                </div>
              )}

              {/* ── Inteligentne podpowiedzi z Teamup dla wybranej daty ── */}
              {teamupSuggestionsForDate.length > 0 && (
                <div className="p-3 bg-gradient-to-r from-indigo-50/90 to-purple-50/90 border border-indigo-200 rounded-xl space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center gap-1.5 text-indigo-950 font-bold text-xs">
                    <Sparkles size={14} className="text-indigo-600" />
                    <span>Znaleziono spotkania w Teamup dla tego dnia ({teamupSuggestionsForDate.length}):</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {teamupSuggestionsForDate.map((sug, idx) => (
                      <button
                        key={sug.id || idx}
                        type="button"
                        onClick={() => handleSelectTeamupSuggestion(sug)}
                        className="w-full text-left p-2.5 bg-white hover:bg-indigo-50/80 border border-indigo-100 hover:border-indigo-300 rounded-xl text-xs transition flex items-center justify-between gap-2.5 cursor-pointer shadow-2xs group"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 group-hover:text-indigo-950 leading-tight">
                            {sug.title}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                            {sug.code ? <strong className="text-indigo-700">{sug.code} • </strong> : ''}
                            {sug.who || sug.speaker || 'Prelegent'} • {sug.time || (sug.start_dt ? `${sug.start_dt.split('T')[1]?.slice(0, 5) || '18:00'} - ${sug.end_dt ? sug.end_dt.split('T')[1]?.slice(0, 5) : '19:30'}` : '18:00 - 19:30')}
                          </p>
                        </div>
                        <span className="text-[10px] bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-2.5 py-1 rounded-lg shrink-0 shadow-2xs transition">
                          Wstaw dane
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="new-meeting-title-input" className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Tytuł / Temat spotkania
                </label>
                <input
                  id="new-meeting-title-input"
                  name="newMeetingTitle"
                  type="text"
                  value={newMeetingForm.title}
                  onChange={(e) => setNewMeetingForm(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="np. Ogólnopolska Konferencja Seksuologiczna"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-meeting-event-mode-select" className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Forma wydarzenia
                  </label>
                  <select
                    id="new-meeting-event-mode-select"
                    name="newMeetingEventMode"
                    value={newMeetingForm.eventMode || 'stacjonarnie'}
                    onChange={(e) => setNewMeetingForm(prev => ({ ...prev, eventMode: e.target.value }))}
                    className="w-full truncate pr-8 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-800 cursor-pointer"
                  >
                    <option value="stacjonarnie">🏫 Stacjonarnie (na uczelni / delegacja)</option>
                    <option value="online">💻 Online (Meet / Teams / Zoom)</option>
                    <option value="hybrydowo">🌐 Hybrydowo (Stacjonarnie i Online)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="new-meeting-time-input" className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Godziny (czas trwania)
                  </label>
                  <input
                    id="new-meeting-time-input"
                    name="newMeetingTime"
                    type="text"
                    value={newMeetingForm.time}
                    onChange={(e) => setNewMeetingForm(prev => ({ ...prev, time: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="18:00 - 19:30"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-meeting-speaker-input" className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Prelegent / Prowadzący
                </label>
                <input
                  id="new-meeting-speaker-input"
                  name="newMeetingSpeaker"
                  type="text"
                  value={newMeetingForm.speaker}
                  onChange={(e) => setNewMeetingForm(prev => ({ ...prev, speaker: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="np. mgr Jan Kowalski"
                />
              </div>

              <div>
                <label htmlFor="new-meeting-default-type-select" className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Kategoria / Typ spotkania
                </label>
                <select
                  id="new-meeting-default-type-select"
                  name="newMeetingDefaultType"
                  value={newMeetingForm.defaultType}
                  onChange={(e) => setNewMeetingForm(prev => ({ ...prev, defaultType: e.target.value }))}
                  className="w-full truncate pr-8 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium cursor-pointer"
                >
                  <optgroup label="Status / Charakter spotkania">
                    <option value="mandatory">◯ Obowiązkowe (wliczane do frekwencji certyfikatu)</option>
                    <option value="optional">◯ Nieobowiązkowe / Dodatkowe (dla chętnych)</option>
                    <option value="project">🔧 Projektowe / techniczne (prace zespołów)</option>
                    <option value="trigger_warning">◯ Trigger Warning (nieobowiązkowe – wrażliwa tematyka)</option>
                    <option value="internal">◯ Wewnętrzne Zarządzanie (organizacyjne)</option>
                  </optgroup>
                  <optgroup label="Format / Kategoria wydarzenia">
                    <option value="conference_passive">Konferencja / Dyskusja (bierny / słuchacz)</option>
                    <option value="workshop_external">Warsztat / Szkolenie</option>
                  </optgroup>
                </select>
              </div>

              {/* ── Łączna liczba uczestników (z gośćmi) ── */}
              <div>
                <label htmlFor="new-meeting-total-participants" className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Łączna liczba uczestników (z gośćmi)
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    id="new-meeting-total-participants"
                    name="newMeetingTotalParticipants"
                    type="number"
                    min="0"
                    value={newMeetingForm.totalParticipants}
                    onChange={(e) => setNewMeetingForm(prev => ({ ...prev, totalParticipants: e.target.value }))}
                    placeholder="np. 45"
                    className="w-full sm:w-36 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-slate-900"
                  />
                  <span className="text-[11px] text-slate-500">
                    Pełna frekwencja z pokoju Google Meet (w tym osoby i goście spoza koła).
                  </span>
                </div>
              </div>

              {/* ── Koła współorganizujące (wydarzenie wspólne) ── */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Koła współorganizujące (wydarzenie wspólne)
                </label>
                <p className="text-[11px] text-slate-500 mb-2">
                  Wybierz inne koła naukowe WSKZ, które współorganizują to wydarzenie:
                </p>
                <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 border border-slate-200 rounded-xl max-h-40 overflow-y-auto">
                  {availableCoOrganizers.map(org => {
                    const isSelected = Array.isArray(newMeetingForm.coOrganizers) && newMeetingForm.coOrganizers.includes(org.orgId);
                    return (
                      <button
                        key={org.orgId}
                        type="button"
                        onClick={() => {
                          setNewMeetingForm(prev => {
                            const cur = Array.isArray(prev.coOrganizers) ? prev.coOrganizers : [];
                            const next = cur.includes(org.orgId)
                              ? cur.filter(id => id !== org.orgId)
                              : [...cur, org.orgId];
                            return { ...prev, coOrganizers: next };
                          });
                        }}
                        className={`text-[10px] font-bold px-2 py-1 rounded-lg border transition cursor-pointer flex items-center gap-1 ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
                        }`}
                      >
                        <span className="opacity-75">{org.number}</span>
                        <span>{org.name}</span>
                        {isSelected && <Check size={11} className="shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
      </Modal>

      {/* ── Modal: ⚠️ Ostrzeżenie przed przeniesieniem do Kosza ───────────── */}
      <Modal
        isOpen={!!meetingToTrash}
        onClose={() => setMeetingToTrash(null)}
        title="⚠️ Przenieść spotkanie do Kosza?"
        subtitle="Bezpieczne usunięcie (Soft Delete)"
        icon={
          <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center shrink-0 text-rose-600">
            <Trash2 size={20} className="text-rose-600" />
          </div>
        }
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setMeetingToTrash(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="button"
              onClick={handleConfirmMoveToTrash}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 shadow-sm transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={13} />
              <span>Przenieś do kosza</span>
            </button>
          </>
        }
      >
        <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-xs text-slate-700 space-y-1.5">
          <div>
            Spotkanie <strong className="text-indigo-900 font-mono">[{meetingToTrash?.code || meetingToTrash?.id}]</strong> - <strong>{meetingToTrash?.title}</strong> oraz powiązane listy obecności zostaną ukryte.
          </div>
          <div className="text-[11px] text-slate-500">
            Będziesz mógł je w każdej chwili przywrócić z Kosza bez utraty danych obecności.
          </div>
        </div>
      </Modal>

      {/* ── Modal: Definitywne trwałe usunięcie z Kosza ──────────────────── */}
      <Modal
        isOpen={!!meetingToPermanentDelete}
        onClose={() => setMeetingToPermanentDelete(null)}
        title="Trwałe usunięcie spotkania"
        subtitle="Operacja jest nieodwracalna"
        icon={
          <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center shrink-0 text-rose-600">
            <AlertTriangle size={20} className="text-rose-600" />
          </div>
        }
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setMeetingToPermanentDelete(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="button"
              onClick={handleConfirmPermanentDelete}
              className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 shadow-sm transition cursor-pointer"
            >
              Definitywnie usuń
            </button>
          </>
        }
      >
        <p className="text-xs text-slate-600">
          Czy na pewno chcesz bezpowrotnie usunąć spotkanie <strong className="text-slate-900">[{meetingToPermanentDelete?.code || meetingToPermanentDelete?.id}] {meetingToPermanentDelete?.title}</strong>? Rekord zniknie z Kosza.
        </p>
      </Modal>

      {/* ── Modal potwierdzenia trwałego usunięcia obecności z Google Sheets ── */}
      <Modal
        isOpen={showClearConfirmModal && !!selectedMeeting}
        onClose={() => setShowClearConfirmModal(false)}
        title="Wyczyścić bazę obecności dla tego spotkania?"
        subtitle="Operacja trwale usunie zarejestrowane obecności z bazy danych Supabase."
        icon={
          <div className="w-11 h-11 rounded-2xl bg-rose-100 border border-rose-200 flex items-center justify-center shrink-0 text-rose-600 shadow-2xs">
            <Trash2 size={22} />
          </div>
        }
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowClearConfirmModal(false)}
              disabled={isClearingAttendance}
              className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              Anuluj
            </button>
            <button
              type="button"
              onClick={async () => {
                await handleClearAttendanceFromDB(selectedMeeting);
                setShowClearConfirmModal(false);
              }}
              disabled={isClearingAttendance}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-sm cursor-pointer disabled:opacity-50"
            >
              {isClearingAttendance ? <Loader2 className="animate-spin" size={13} /> : <Trash2 size={13} />}
              <span>{isClearingAttendance ? 'Usuwanie z bazy…' : 'Tak, wyczyść trwale'}</span>
            </button>
          </>
        }
      >
        {selectedMeeting && (
          <div className="space-y-4">
            {/* Wizytówka spotkania z metrykami */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/60 pb-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200">
                    {selectedMeeting.code || 'M??'}
                  </span>
                  <span className="text-xs font-semibold text-slate-800 line-clamp-1">
                    {selectedMeeting.title || 'Spotkanie koła'}
                  </span>
                </div>
                <span className="text-[11px] font-mono font-medium text-slate-500 shrink-0">
                  {selectedMeeting.formattedDate || selectedMeeting.date || '—'}
                </span>
              </div>

              {/* Informacja o uczestnikach do wyzerowania */}
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Liczba zarejestrowanych uczestników:</span>
                <span className="font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                  {selectedMeeting.attendeesCount || selectedMeeting.attendees?.length || 0} osób
                </span>
              </div>
            </div>

            {/* Ostrzeżenie o skutkach */}
            <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-900 leading-relaxed flex items-start gap-2">
              <AlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={15} />
              <span>
                <strong>Uwaga:</strong> Usunięcie obecności spowoduje odliczenie punktów za to spotkanie u wszystkich zapisanych uczestników oraz zmianę statusu spotkania na <em>„Zaplanowane”</em>.
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Printable Meeting Minutes Protocol (A4) ── */}
      {isPrintingProtocol && currentSelectedMeeting && createPortal(
        <div id="protocol-print-container" className="protocol-print-container hidden print:block bg-white p-0 m-0">
          <style>{`
            @page {
              size: A4 portrait;
              margin: 15mm 15mm 15mm 15mm;
            }
            @media print {
              html,
              body.printing-meeting-protocol {
                background: #ffffff !important;
                color: #000000 !important;
                margin: 0 !important;
                padding: 0 !important;
                width: 100% !important;
                overflow: visible !important;
              }
              body.printing-meeting-protocol > #root,
              body.printing-meeting-protocol > *:not(#protocol-print-container) {
                display: none !important;
              }
              body.printing-meeting-protocol #protocol-print-container,
              body.printing-meeting-protocol .protocol-print-container {
                display: block !important;
                position: static !important;
                width: 100% !important;
                max-width: none !important;
                min-height: auto !important;
                height: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                box-shadow: none !important;
                overflow: visible !important;
                z-index: auto !important;
              }
              body.printing-meeting-protocol #skn-a4-print-area {
                display: block !important;
                position: static !important;
                width: 100% !important;
                max-width: none !important;
                min-height: auto !important;
                height: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
                box-shadow: none !important;
                background: #ffffff !important;
                overflow: visible !important;
              }
              body.printing-meeting-protocol #skn-a4-print-area > div:first-child {
                display: block !important;
                padding: 0 !important;
                margin: 0 !important;
                width: 100% !important;
              }
              body.printing-meeting-protocol .print-document,
              body.printing-meeting-protocol .protocol-main-page {
                display: block !important;
                width: 100% !important;
                padding: 0 !important;
                margin: 0 !important;
                overflow: visible !important;
              }
              body.printing-meeting-protocol h1,
              body.printing-meeting-protocol h2,
              body.printing-meeting-protocol h3,
              body.printing-meeting-protocol .protocol-section-header,
              body.printing-meeting-protocol .protocol-metadata-table,
              body.printing-meeting-protocol .signatures-block,
              body.printing-meeting-protocol .document-standard-header {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
              }
              body.printing-meeting-protocol .protocol-section-header {
                break-after: avoid !important;
                page-break-after: avoid !important;
              }
              body.printing-meeting-protocol .protocol-appendix-page,
              body.printing-meeting-protocol .attachment-page {
                display: block !important;
                width: 100% !important;
                break-before: page !important;
                page-break-before: always !important;
                padding-top: 0 !important;
                padding-left: 0 !important;
                padding-right: 0 !important;
                overflow: visible !important;
              }
            }
          `}</style>
          <OfficialWskzDocumentSheet
            org={currentOrg}
            academicYear={academicYear || '2025/2026'}
            docNumber={protocolForm.protocolNumber}
            isMultiPage={true}
          >
            <OfficialMeetingMinutesTemplate
              meeting={currentSelectedMeeting}
              protocolData={protocolForm}
              org={currentOrg}
              academicYear={academicYear || '2025/2026'}
              supervisors={currentOrg.supervisors}
            />
          </OfficialWskzDocumentSheet>
        </div>,
        document.body
      )}
    </div>
  );
}


