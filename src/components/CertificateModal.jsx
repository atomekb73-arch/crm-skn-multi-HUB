import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Printer,
  FileText,
  Award,
  ClipboardList,
  Copy,
  Check,
  Sparkles,
  Download,
  Share2,
  Calendar,
} from 'lucide-react';
import {
  MembershipCertificateTemplate,
  AnnualReportProtocolTemplate,
  generateDocumentNumber,
  formatPolishDate,
  getOrgMetadata,
} from './DocumentTemplates';
import {
  SpeakerDiplomaTemplate,
  SpeakerDiplomaConfigurator,
  getSpeakerTemplateDef,
} from './SpeakerDiplomaTemplates';
import { OfficialWskzDocumentSheet, A4PreviewScaler } from './OfficialWskzDocumentA4';
import { useSettings } from '../context/SettingsContext';
import { useAcademicYear } from '../context/AcademicYearContext';
import { useOrg } from '../context/OrgContext';
import { getCurrentAcademicYear } from '../utils/academicYear';
import { getStoredSupervisors } from '../utils/specialRoles';
import { calculateMemberYearStats } from '../utils/meetingTypes';
import { getAcademicScope } from '../utils/academicScope';
import { deduplicateBoard } from '../services/settingsService';

export default function CertificateModal({
  isOpen,
  onClose,
  member,
  initialDocType = 'membership', // 'membership', 'speaker', 'protocol'
  freqData = { freq: 100, present: 12, absent: 0 },
  points = 0,
  allMembers = [],
  meetings = [],
  academicYear: propAcademicYear,
}) {
  const academicYearCtx = useAcademicYear();
  const [selectedAcademicYear, setSelectedAcademicYear] = useState(
    () => propAcademicYear || academicYearCtx?.academicYear || getCurrentAcademicYear()
  );
  const academicYear = selectedAcademicYear;
  const academicYearOptions = academicYearCtx?.academicYearOptions || [];

  const [docType, setDocType] = useState(initialDocType);
  const [presentationTopic, setPresentationTopic] = useState('Wprowadzenie do problematyki badawczej i metodologii klinicznej');
  const [speakerTemplateId, setSpeakerTemplateId] = useState('classic');
  const [speakerPaletteId, setSpeakerPaletteId] = useState('classic_amber');
  const [speakerOrientation, setSpeakerOrientation] = useState('portrait');
  const [copied, setCopied] = useState(false);
  const { supervisors: contextSupervisors } = useSettings() || {};
  const orgCtx = useOrg();
  const currentOrg = orgCtx?.currentOrg;

  const supervisors = contextSupervisors && contextSupervisors.length > 0
    ? contextSupervisors
    : getStoredSupervisors();

  useEffect(() => {
    if (initialDocType) {
      setDocType(initialDocType);
    }
  }, [initialDocType, isOpen]);

  useEffect(() => {
    if (propAcademicYear) {
      setSelectedAcademicYear(propAcademicYear);
    } else if (academicYearCtx?.academicYear) {
      setSelectedAcademicYear(academicYearCtx.academicYear);
    }
  }, [propAcademicYear, academicYearCtx?.academicYear, isOpen]);

  // Dynamiczne przeliczanie statystyk studenta według wybranego roku akademickiego (SSOT)
  const activeStats = useMemo(() => {
    if (!member) return null;
    const orgId = currentOrg?.id || member?.organization_id || 'skn_seksuologii';

    let rawTenures = [];
    try {
      const saved =
        localStorage.getItem(`skn_board_tenures_${orgId}`) ||
        localStorage.getItem('skn_board_tenures');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) rawTenures = deduplicateBoard(parsed, orgId);
      }
    } catch {}

    let ewidencja = [];
    try {
      const savedEw =
        localStorage.getItem(`crm_ewidencja_${orgId}`) ||
        localStorage.getItem('crm_ewidencja');
      if (savedEw) {
        const parsedEw = JSON.parse(savedEw);
        if (Array.isArray(parsedEw)) {
          ewidencja = parsedEw.filter(e => !e?.organization_id || e.organization_id === orgId);
        }
      }
    } catch {}

    const scope = getAcademicScope(selectedAcademicYear);
    return calculateMemberYearStats(
      member,
      ewidencja,
      meetings,
      {},
      {
        academicYear: selectedAcademicYear,
        startDate: scope?.startDate,
        endDate: scope?.endDate,
        scope,
        boardTenures: rawTenures,
        orgId,
        organization_id: orgId,
      }
    );
  }, [member, selectedAcademicYear, currentOrg?.id, meetings]);

  if (!isOpen) return null;

  const { tag: orgTag } = getOrgMetadata(currentOrg);

  const currentDocNumber = generateDocumentNumber(
    docType === 'speaker' ? 'SPEAKER' : docType === 'protocol' ? 'PROTOKOL-DZIEKANAT' : 'CERT',
    docType === 'protocol' ? 'ALL' : member?.index,
    academicYear,
    orgTag
  );

  const handlePrint = () => {
    window.print();
  };

  const handleCopyDocNumber = () => {
    navigator.clipboard.writeText(currentDocNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      {/* ── CSS Print Styles for Exact A4 Output ── */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #print-document-container,
          #print-document-container * {
            visibility: visible !important;
          }
          #print-document-container {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
          }
          .doc-a4-sheet {
            box-sizing: border-box !important;
            box-shadow: none !important;
            border: none !important;
            width: 100% !important;
            max-width: 100% !important;
            min-height: auto !important;
            max-height: 275mm !important;
            height: 100% !important;
            margin: 0 auto !important;
            padding: 4mm 6mm !important;
            background: #ffffff !important;
            color: #0f172a !important;
            position: relative !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            page-break-after: avoid !important;
            break-after: avoid !important;
            overflow: hidden !important;
          }
          .doc-a4-sheet.doc-a4-multipage,
          .doc-a4-multipage {
            min-height: auto !important;
            max-height: none !important;
            height: auto !important;
            padding: 2mm 2mm !important;
            overflow: visible !important;
            page-break-after: auto !important;
            break-after: auto !important;
          }
          .cert-frame-outer {
            position: absolute !important;
            inset: 3mm !important;
            pointer-events: none !important;
          }
          .cert-frame-inner {
            position: absolute !important;
            inset: 4.5mm !important;
            pointer-events: none !important;
          }
          .signature-block,
          .signatures-block {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          #print-document-container [data-a4-scale-wrapper],
          #print-document-container [data-a4-scale-inner] {
            width: auto !important;
            height: auto !important;
            transform: none !important;
          }
          #print-document-container #skn-a4-print-area {
            width: ${speakerOrientation === 'landscape' ? '297mm' : '210mm'} !important;
            max-width: ${speakerOrientation === 'landscape' ? '297mm' : '210mm'} !important;
            height: ${speakerOrientation === 'landscape' ? '209.5mm' : '296.5mm'} !important;
            min-height: ${speakerOrientation === 'landscape' ? '209.5mm' : '296.5mm'} !important;
            max-height: ${speakerOrientation === 'landscape' ? '209.5mm' : '296.5mm'} !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
            overflow: hidden !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @page {
            size: A4 ${docType === 'speaker' ? speakerOrientation : 'portrait'};
            margin: ${docType === 'speaker' ? '0' : '8mm 8mm 8mm 8mm'};
          }
        }
      `}</style>

      <div className="bg-slate-900 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden text-slate-100 print:bg-transparent print:border-none print:shadow-none">
        
        {/* ── Modal Header & Controls (Hidden during Print) ── */}
        <div className="p-4 sm:px-6 border-b border-slate-800 bg-slate-950/90 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
              <Award size={22} />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>Generator Dokumentów & Zaświadczeń</span>
                <select
                  value={academicYear}
                  onChange={(e) => setSelectedAcademicYear(e.target.value)}
                  className="text-xs font-mono font-medium text-indigo-300 bg-slate-800 hover:bg-slate-700/80 px-2 py-0.5 rounded-lg border border-slate-700 outline-none cursor-pointer focus:ring-1 focus:ring-indigo-400"
                  title="Zmień rok akademicki generowanego dokumentu"
                >
                  {academicYearOptions.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-slate-900 text-white">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </h2>
              <p className="text-xs text-slate-400">
                {docType === 'protocol'
                  ? 'Zbiorczy protokół roczny z działalności koła'
                  : `Student: ${member?.fullName || member?.name || 'Wybierz członka'}`}
              </p>
            </div>
          </div>

          {/* Template Switcher Buttons */}
          <div className="flex items-center gap-1.5 bg-slate-800/90 p-1 rounded-xl border border-slate-700/80">
            <button
              onClick={() => setDocType('membership')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                docType === 'membership'
                  ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <FileText size={14} />
              <span>Zaświadczenie Członka</span>
            </button>

            <button
              onClick={() => setDocType('speaker')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                docType === 'speaker'
                  ? 'bg-amber-600 text-white shadow-sm font-semibold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <Award size={14} />
              <span>Dyplom Prelegenta</span>
            </button>

            <button
              onClick={() => setDocType('protocol')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                docType === 'protocol'
                  ? 'bg-emerald-600 text-white shadow-sm font-semibold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <ClipboardList size={14} />
              <span>Protokół Dziekanatu</span>
            </button>
          </div>

          {/* Action Buttons: Print & Close */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyDocNumber}
              className="px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Skopiuj unikalny numer dokumentu"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copied ? 'Skopiowano!' : 'Kopiuj Nr'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-900/30 transition-all cursor-pointer"
            >
              <Printer size={15} />
              <span>Drukuj / Pobierz PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Zamknij podgląd"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* ── Sub-bar for Custom Settings (Speaker Topic + Template/Palette/Orientation) ── */}
        {docType === 'speaker' && (
          <div className="bg-slate-950 px-6 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
            <div className="flex items-center gap-2.5 flex-1 min-w-[240px]">
              <label htmlFor="presentation-topic-input" className="text-slate-400 whitespace-nowrap font-medium">Temat prelekcji:</label>
              <input
                id="presentation-topic-input"
                name="presentationTopic"
                type="text"
                value={presentationTopic}
                onChange={(e) => setPresentationTopic(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1 text-xs text-white focus:outline-none focus:border-amber-500 font-sans"
                placeholder="Wpisz temat prezentacji prelegenta..."
              />
            </div>
            <SpeakerDiplomaConfigurator
              compact
              templateId={speakerTemplateId}
              onChangeTemplate={setSpeakerTemplateId}
              paletteId={speakerPaletteId}
              onChangePalette={setSpeakerPaletteId}
              orientation={speakerOrientation}
              onChangeOrientation={setSpeakerOrientation}
            />
          </div>
        )}

        {/* ── Live Printable Document Preview Area ── */}
        <div className="flex-1 p-4 sm:p-8 overflow-y-auto bg-slate-950/60 flex justify-center items-start print:p-0 print:bg-transparent">
          <div id="print-document-container" className="w-full">
            {docType === 'membership' && (
              <MembershipCertificateTemplate
                member={member || (allMembers && allMembers[0]) || { fullName: 'Imię i Nazwisko Studenta', index: '00000', field: 'Psychologia' }}
                freqData={activeStats || freqData || { freq: 100, present: 12, absent: 0 }}
                points={activeStats ? activeStats.totalPoints : (typeof points === 'number' ? points : 0)}
                supervisors={supervisors}
                academicYear={academicYear}
                org={currentOrg}
              />
            )}

            {docType === 'speaker' && (
              <A4PreviewScaler orientation={speakerOrientation}>
                <OfficialWskzDocumentSheet
                  org={currentOrg}
                  academicYear={academicYear}
                  docNumber={currentDocNumber}
                  orientation={speakerOrientation}
                  customChrome={Boolean(getSpeakerTemplateDef(speakerTemplateId)?.usesCustomChrome)}
                >
                  <SpeakerDiplomaTemplate
                    member={member || (allMembers && allMembers[0]) || { fullName: 'Imię i Nazwisko Studenta', index: '00000', field: 'Psychologia' }}
                    presentationTopic={presentationTopic}
                    supervisors={supervisors}
                    academicYear={academicYear}
                    org={currentOrg}
                    templateId={speakerTemplateId}
                    paletteId={speakerPaletteId}
                    orientation={speakerOrientation}
                    docNumberOverride={currentDocNumber}
                  />
                </OfficialWskzDocumentSheet>
              </A4PreviewScaler>
            )}

            {docType === 'protocol' && (
              <AnnualReportProtocolTemplate
                members={allMembers || []}
                meetings={meetings || []}
                supervisors={supervisors}
                academicYear={academicYear}
                org={currentOrg}
              />
            )}
          </div>
        </div>

        {/* ── Modal Footer Info ── */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950 text-xs text-slate-400 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Format: Arkusz A4 gotowy do druku i bezpośredniego zapisu w PDF.</span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            ID: {currentDocNumber}
          </span>
        </div>

      </div>
    </div>
  );
}
