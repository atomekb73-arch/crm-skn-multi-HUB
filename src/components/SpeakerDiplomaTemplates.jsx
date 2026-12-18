import React, { useState, useRef } from 'react';
import {
  Award,
  Check,
  Image as ImageIcon,
  Layers,
  Palette,
  PenTool,
  RectangleHorizontal,
  RectangleVertical,
  Trash2,
  Upload,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { getCurrentAcademicYear } from '../utils/academicYear';
import {
  DocumentSignaturesBlock,
  DocumentStandardFooter,
  DocumentStandardHeader,
  formatOrgGenitive,
  formatPolishDate,
  formatSupervisorAffiliation,
  formatSupervisorName,
  formatSupervisorRole,
  generateDocumentNumber,
  getActiveSupervisors,
  getOrgAffiliationSub,
  getOrgMetadata,
} from './DocumentTemplates';

// ─── 1. PALETY KOLORYSTYCZNE (BEZPIECZNE W DRUKU CMYK/RGB) ──────────────────
export const SPEAKER_DIPLOMA_PALETTES = [
  {
    id: 'classic_amber',
    name: 'Klasyczny Indygo & Złoty Bursztyn',
    shortName: 'Domyślny WSKZ',
    primary: '#1E1B4B',
    secondary: '#312E81',
    accent: '#D97706',
    accentSoft: '#F59E0B',
    surface: '#FFFFFF',
    cardBg: '#FFFBEB',
    border: '#FDE68A',
    borderStrong: '#F59E0B',
    textMain: '#0F172A',
    textMuted: '#64748B',
    badgeBg: '#FEF3C7',
    badgeText: '#92400E',
    sidebarText: '#FFFFFF',
    sidebarMuted: '#E0E7FF',
  },
  {
    id: 'navy_gold',
    name: 'Granat Akademicki & Złoto',
    shortName: 'Granat & Złoto',
    primary: '#1E3A5F',
    secondary: '#152A45',
    accent: '#B4975A',
    accentSoft: '#C9AF76',
    surface: '#FDFCF9',
    cardBg: '#F7F3E8',
    border: '#DFD2B5',
    borderStrong: '#B4975A',
    textMain: '#13263F',
    textMuted: '#475569',
    badgeBg: '#F4EFE1',
    badgeText: '#1E3A5F',
    sidebarText: '#FFFFFF',
    sidebarMuted: '#DCE6F2',
  },
  {
    id: 'mono_charcoal',
    name: 'Klasyczna Czerń & Szarość (Monochromatyczny)',
    shortName: 'Monochrom B&W',
    primary: '#1F2937',
    secondary: '#111827',
    accent: '#6B7280',
    accentSoft: '#9CA3AF',
    surface: '#FFFFFF',
    cardBg: '#F9FAFB',
    border: '#D1D5DB',
    borderStrong: '#4B5563',
    textMain: '#111827',
    textMuted: '#4B5563',
    badgeBg: '#F3F4F6',
    badgeText: '#1F2937',
    sidebarText: '#FFFFFF',
    sidebarMuted: '#E5E7EB',
  },
  {
    id: 'sage_beige',
    name: 'Pastelowa Szałwia & Beż',
    shortName: 'Szałwia & Beż',
    primary: '#4A6B5D',
    secondary: '#375247',
    accent: '#9E896B',
    accentSoft: '#C4B399',
    surface: '#FBF9F5',
    cardBg: '#F5F2EB',
    border: '#D3DDD7',
    borderStrong: '#4A6B5D',
    textMain: '#1F2E28',
    textMuted: '#52635B',
    badgeBg: '#EAEFE9',
    badgeText: '#375247',
    sidebarText: '#FFFFFF',
    sidebarMuted: '#E3ECE7',
  },
  {
    id: 'burgundy_sand',
    name: 'Bordo Uniwersyteckie & Piasek',
    shortName: 'Bordo & Piasek',
    primary: '#6B2737',
    secondary: '#4F1B27',
    accent: '#C8B69E',
    accentSoft: '#D7C8B4',
    surface: '#FCF9F6',
    cardBg: '#F7F2EB',
    border: '#DFD2C3',
    borderStrong: '#6B2737',
    textMain: '#2A1218',
    textMuted: '#5F4B50',
    badgeBg: '#F3EAE4',
    badgeText: '#6B2737',
    sidebarText: '#FFFFFF',
    sidebarMuted: '#F3E3E7',
  },
  {
    id: 'steel_blue',
    name: 'Chłodny Błękit & Stal',
    shortName: 'Błękit & Stal',
    primary: '#3B5978',
    secondary: '#2B4259',
    accent: '#94A3B8',
    accentSoft: '#CBD5E1',
    surface: '#F9FBFD',
    cardBg: '#F1F5F9',
    border: '#CBD5E1',
    borderStrong: '#3B5978',
    textMain: '#162434',
    textMuted: '#475569',
    badgeBg: '#E7EEF5',
    badgeText: '#2B4259',
    sidebarText: '#FFFFFF',
    sidebarMuted: '#DCE7F3',
  },
];

// ─── 2. DEFINICJE 5 KROJÓW (SZABLONÓW) DYPLOMÓW ─────────────────────────────
export const SPEAKER_DIPLOMA_TEMPLATES = [
  {
    id: 'classic',
    name: 'Klasyczny',
    subtitle: 'Domyślny układ WSKZ',
    badge: 'Domyślny',
    description: 'Dotychczasowy oficjalny układ z belką uczelnianą, medalem i ramką tematu.',
    usesCustomChrome: false,
  },
  {
    id: 'gala',
    name: 'Super elegancki',
    subtitle: 'Gala / Konferencyjny',
    badge: 'Prestiżowy',
    description: 'Podwójna ramka z narożnikami giloszowymi, szeryfowa typografia i pieczęć Koła.',
    usesCustomChrome: true,
  },
  {
    id: 'academic',
    name: 'Akademicki',
    subtitle: 'Minimalistyczny / Uczelniany',
    badge: 'Uczelniany',
    description: 'Nowoczesna siatka typograficzna z dużą przestrzenią oddechu i blokiem metadanych.',
    usesCustomChrome: true,
  },
  {
    id: 'editorial',
    name: 'Stylizowany',
    subtitle: 'Nowoczesny / Redakcyjny',
    badge: 'Redakcyjny',
    description: 'Asymetryczny panel boczny w kolorze przewodnim i wyeksponowany cytat wystąpienia.',
    usesCustomChrome: true,
  },
  {
    id: 'formal',
    name: 'Kompaktowy / Formalny',
    subtitle: 'Zaświadczeniowy (Dorobek)',
    badge: 'Formalny',
    description: 'Oficjalne zaświadczenie instytucjonalne z sygnaturą, tabelą merytoryczną i podpisami.',
    usesCustomChrome: true,
  },
];

export function getSpeakerPalette(paletteId) {
  return SPEAKER_DIPLOMA_PALETTES.find((p) => p.id === paletteId) || SPEAKER_DIPLOMA_PALETTES[0];
}

export function getSpeakerTemplateDef(templateId) {
  return SPEAKER_DIPLOMA_TEMPLATES.find((t) => t.id === templateId) || SPEAKER_DIPLOMA_TEMPLATES[0];
}

// ─── 3. ADAPTACYJNA TYPOGRAFIA (AUTO-FIT DLA DŁUGICH NAZWISK I TYTUŁÓW) ────
function getAdaptiveNameStyle(name = '', isLandscape = false, isSerif = false) {
  const len = String(name || '').trim().length;
  let fontSize = isLandscape ? '22pt' : '24pt';
  if (len > 42) {
    fontSize = isLandscape ? '15pt' : '16pt';
  } else if (len > 30) {
    fontSize = isLandscape ? '18pt' : '19.5pt';
  } else if (len > 22) {
    fontSize = isLandscape ? '20pt' : '22pt';
  }

  return {
    fontSize,
    lineHeight: 1.18,
    textWrap: 'balance',
    overflowWrap: 'break-word',
    wordBreak: 'normal',
    fontFamily: isSerif
      ? "'Playfair Display', 'Cormorant Garamond', Georgia, serif"
      : "'Plus Jakarta Sans', 'Inter', Arial, sans-serif",
  };
}

function getAdaptiveTopicStyle(topic = '', isLandscape = false, isSerif = false) {
  const len = String(topic || '').trim().length;
  let fontSize = isLandscape ? '13.5pt' : '14.5pt';
  let lineHeight = 1.42;

  if (len > 230) {
    fontSize = isLandscape ? '9.5pt' : '10pt';
    lineHeight = 1.32;
  } else if (len > 165) {
    fontSize = isLandscape ? '10.5pt' : '11pt';
    lineHeight = 1.35;
  } else if (len > 110) {
    fontSize = isLandscape ? '11.5pt' : '12.5pt';
    lineHeight = 1.38;
  } else if (len > 65) {
    fontSize = isLandscape ? '12.5pt' : '13.5pt';
    lineHeight = 1.4;
  }

  return {
    fontSize,
    lineHeight,
    // Apply text-wrap: balance only to shorter titles (<= 6 lines limit in Chromium)
    textWrap: len <= 165 ? 'balance' : 'pretty',
    overflowWrap: 'break-word',
    wordBreak: 'normal',
    fontFamily: isSerif
      ? "'Cormorant Garamond', 'Playfair Display', Georgia, serif"
      : "'Inter', 'Plus Jakarta Sans', Arial, sans-serif",
  };
}

// ─── 4. WEKTOROWE ORNAMENTY, PIECZĘĆ KOŁA I MINIATURY SZABLONÓW ─────────────
function GalaCornerOrnament({ color = '#B4975A', position = 'top-left' }) {
  const rotations = {
    'top-left': 'rotate(0)',
    'top-right': 'rotate(90deg)',
    'bottom-right': 'rotate(180deg)',
    'bottom-left': 'rotate(270deg)',
  };
  return (
    <svg
      width="44"
      height="44"
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      style={{
        transform: rotations[position] || 'none',
        pointerEvents: 'none',
      }}
    >
      <path d="M2 42V8C2 4.68629 4.68629 2 8 2H42" stroke={color} strokeWidth="1.6" />
      <path d="M7 36V11C7 8.79086 8.79086 7 11 7H36" stroke={color} strokeWidth="0.9" strokeOpacity="0.75" />
      <rect x="5.5" y="5.5" width="7" height="7" stroke={color} strokeWidth="1.1" />
      <circle cx="18" cy="7" r="1.6" fill={color} />
      <circle cx="7" cy="18" r="1.6" fill={color} />
      <path d="M12.5 12.5L21 21" stroke={color} strokeWidth="0.8" strokeOpacity="0.55" />
    </svg>
  );
}

function ClubSealMedallion({ primary = '#1E3A5F', accent = '#B4975A', orgTag = 'SKN', yearSlug = '2026', size = 76 }) {
  const cleanTag = String(orgTag || 'SKN').slice(0, 10).toUpperCase();
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true" className="shrink-0">
      {/* Ząbkowana rozeta zewnętrzna */}
      <circle cx="50" cy="50" r="46" stroke={accent} strokeWidth="1.5" strokeDasharray="3 2.2" />
      <circle cx="50" cy="50" r="41" fill={primary} fillOpacity="0.06" stroke={primary} strokeWidth="1.6" />
      <circle cx="50" cy="50" r="36" stroke={accent} strokeWidth="0.9" />
      <circle cx="50" cy="50" r="26" fill={primary} />
      {/* Gwiazdki giloszowe */}
      <circle cx="50" cy="11.5" r="1.7" fill={accent} />
      <circle cx="50" cy="88.5" r="1.7" fill={accent} />
      <circle cx="11.5" cy="50" r="1.7" fill={accent} />
      <circle cx="88.5" cy="50" r="1.7" fill={accent} />
      {/* Tekst centralny w pieczęci */}
      <text
        x="50"
        y="48"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize={cleanTag.length > 6 ? '7.5' : '9.5'}
        fontWeight="700"
        fontFamily="'Plus Jakarta Sans', 'Inter', Arial, sans-serif"
        letterSpacing="0.8"
      >
        {cleanTag}
      </text>
      <line x1="33" y1="53.5" x2="67" y2="53.5" stroke={accent} strokeWidth="1" />
      <text
        x="50"
        y="63"
        textAnchor="middle"
        fill={accent}
        fontSize="7.5"
        fontWeight="700"
        fontFamily="'Inter', monospace"
        letterSpacing="1"
      >
        WSKZ • {String(yearSlug).slice(0, 4)}
      </text>
    </svg>
  );
}

function GuillocheWatermark({ color = '#1E3A5F' }) {
  return (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none select-none"
      style={{ width: '100%', height: '100%', opacity: 0.045 }}
    >
      <circle cx="120" cy="120" r="108" stroke={color} strokeWidth="0.9" />
      <circle cx="120" cy="120" r="92" stroke={color} strokeWidth="0.7" strokeDasharray="4 3" />
      <circle cx="120" cy="120" r="74" stroke={color} strokeWidth="0.8" />
      <ellipse cx="120" cy="120" rx="105" ry="42" stroke={color} strokeWidth="0.7" />
      <ellipse cx="120" cy="120" rx="105" ry="42" stroke={color} strokeWidth="0.7" transform="rotate(45 120 120)" />
      <ellipse cx="120" cy="120" rx="105" ry="42" stroke={color} strokeWidth="0.7" transform="rotate(90 120 120)" />
      <ellipse cx="120" cy="120" rx="105" ry="42" stroke={color} strokeWidth="0.7" transform="rotate(135 120 120)" />
    </svg>
  );
}

function TemplateThumbnailSvg({ templateId, palette, isLandscape }) {
  const w = isLandscape ? 68 : 48;
  const h = isLandscape ? 48 : 66;
  const p = palette.primary;
  const a = palette.accent;
  const bg = palette.surface;

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="rounded-xs border border-slate-300/80 shadow-2xs shrink-0 transition-all"
      aria-hidden="true"
    >
      <rect x="0" y="0" width={w} height={h} fill={bg} />
      {templateId === 'classic' && (
        <>
          <rect x="0" y="0" width={w} height="5" fill="#1E3A8A" fillOpacity="0.18" />
          <circle cx={w / 2} cy={h * 0.27} r="4" fill={palette.badgeBg} stroke={a} strokeWidth="1" />
          <rect x={w * 0.2} y={h * 0.41} width={w * 0.6} height="2.6" rx="1" fill={p} />
          <line x1={w * 0.22} y1={h * 0.47} x2={w * 0.78} y2={h * 0.47} stroke={a} strokeWidth="1" />
          <rect x={w * 0.14} y={h * 0.54} width={w * 0.72} height={h * 0.19} rx="2.5" fill={palette.cardBg} stroke={a} strokeWidth="0.7" />
          <rect x="0" y={h - 4} width={w} height="4" fill={p} />
        </>
      )}
      {templateId === 'gala' && (
        <>
          <rect x="3" y="3" width={w - 6} height={h - 6} fill="none" stroke={a} strokeWidth="1.1" />
          <rect x="5.2" y="5.2" width={w - 10.4} height={h - 10.4} fill="none" stroke={p} strokeWidth="0.5" strokeOpacity="0.5" />
          <rect x={w * 0.24} y={h * 0.24} width={w * 0.52} height="2.4" rx="1" fill={p} />
          <rect x={w * 0.18} y={h * 0.42} width={w * 0.64} height="3.2" rx="1" fill={p} />
          <rect x={w * 0.18} y={h * 0.56} width={w * 0.64} height="2" rx="1" fill={a} />
          <circle cx={w / 2} cy={h * 0.76} r="4.2" fill={p} stroke={a} strokeWidth="1" />
        </>
      )}
      {templateId === 'academic' && (
        <>
          <rect x="0" y="0" width={w} height="3.5" fill={p} />
          <rect x="0" y="3.5" width={w} height="1.2" fill={a} />
          <rect x="6" y="10" width={w * 0.35} height="2" fill={a} />
          <rect x="6" y="16" width={w * 0.68} height="3.5" fill={p} />
          <rect x="6" y="25" width={w - 12} height={h * 0.25} fill={palette.cardBg} stroke={palette.border} strokeWidth="0.8" />
          <line x1="6" y1={h - 9} x2={w * 0.42} y2={h - 9} stroke={p} strokeWidth="0.8" strokeOpacity="0.5" />
          <line x1={w * 0.56} y1={h - 9} x2={w - 6} y2={h - 9} stroke={p} strokeWidth="0.8" strokeOpacity="0.5" />
        </>
      )}
      {templateId === 'editorial' && (
        <>
          <rect x="0" y="0" width={w * 0.28} height={h} fill={p} />
          <circle cx={w * 0.14} cy={h * 0.24} r="3.8" fill={a} />
          <rect x={w * 0.36} y={h * 0.2} width={w * 0.5} height="3.2" fill={p} />
          <rect x={w * 0.36} y={h * 0.36} width={w * 0.52} height="2.5" fill={p} fillOpacity="0.8" />
          <rect x={w * 0.36} y={h * 0.5} width={w * 0.54} height={h * 0.22} fill={palette.cardBg} />
          <line x1={w * 0.36} y1={h * 0.5} x2={w * 0.36} y2={h * 0.72} stroke={a} strokeWidth="1.8" />
        </>
      )}
      {templateId === 'formal' && (
        <>
          <rect x="5" y="6" width={w - 10} height="4" fill={p} fillOpacity="0.14" />
          <line x1="5" y1="12" x2={w - 5} y2="12" stroke={p} strokeWidth="1" />
          <rect x={w * 0.2} y="16" width={w * 0.6} height="2.6" fill={p} />
          <rect x="5" y="23" width={w - 10} height={h * 0.34} fill="none" stroke={palette.borderStrong} strokeWidth="0.7" />
          <line x1="5" y1="30" x2={w - 5} y2="30" stroke={palette.border} strokeWidth="0.6" />
          <rect x="5" y={h - 12} width={(w - 12) / 2} height="6" fill={palette.cardBg} stroke={palette.border} strokeWidth="0.5" />
          <rect x={6 + (w - 12) / 2} y={h - 12} width={(w - 12) / 2} height="6" fill={palette.cardBg} stroke={palette.border} strokeWidth="0.5" />
        </>
      )}
    </svg>
  );
}

// ─── 5. REUŻYWALNY BLOK PODPISÓW Z OBSŁUGĄ SKANÓW PNG I STYLÓW SZABLONU ────
function StyledSignaturesGrid({
  activeSupervisors = [],
  orgShortName = 'Koło Naukowe',
  orgName = '',
  orgUnit = 'Wydział Psychologii WSKZ',
  chairpersonTitle = 'Przewodniczący Koła Naukowego',
  chairpersonName = '',
  chairpersonSub = null,
  chairpersonSignatureImg = '',
  supervisorSignatureImg = '',
  palette,
  isLandscape = false,
  variant = 'line', // 'line' | 'boxed' | 'minimal'
  showSeal = false,
  orgTag = 'SKN',
  academicYear = '2026/2027',
}) {
  const supervisorsToRender = activeSupervisors.slice(0, 2);
  const totalCols = 1 + supervisorsToRender.length + (showSeal ? 1 : 0);
  const gridColsStyle = {
    gridTemplateColumns: `repeat(${Math.max(2, totalCols)}, minmax(0, 1fr))`,
  };

  const resolvedChairSub = chairpersonSub || orgShortName || orgName;

  if (variant === 'boxed') {
    return (
      <div
        className="signature-block signatures-block w-full break-inside-avoid"
        style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
      >
        <div className="grid gap-3" style={gridColsStyle}>
          {/* Box 1: Przewodniczący */}
          <div
            className="rounded-lg p-2.5 flex flex-col justify-between text-center"
            style={{
              border: `1px solid ${palette.border}`,
              backgroundColor: palette.cardBg,
            }}
          >
            <div className="h-9 flex items-end justify-center pb-1 border-b border-dashed" style={{ borderColor: palette.borderStrong }}>
              {chairpersonSignatureImg ? (
                <img
                  src={chairpersonSignatureImg}
                  alt="Podpis Przewodniczącego"
                  className="max-h-8 w-auto object-contain mx-auto"
                />
              ) : (
                <span className="text-[8pt] italic opacity-60" style={{ color: palette.textMuted }}>
                  [Podpis elektroniczny]
                </span>
              )}
            </div>
            <div className="pt-1.5 space-y-0.5">
              {chairpersonName && (
                <div className="text-[9.5pt] font-bold leading-tight" style={{ color: palette.textMain }}>
                  {chairpersonName}
                </div>
              )}
              <div className="text-[8.5pt] font-semibold leading-tight" style={{ color: palette.primary }}>
                {chairpersonTitle}
              </div>
              {resolvedChairSub && (
                <div className="text-[7.5pt] leading-tight" style={{ color: palette.textMuted }}>
                  {resolvedChairSub}
                </div>
              )}
            </div>
          </div>

          {/* Boxy Opiekunów */}
          {supervisorsToRender.map((sup, idx) => (
            <div
              key={idx}
              className="rounded-lg p-2.5 flex flex-col justify-between text-center"
              style={{
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.cardBg,
              }}
            >
              <div className="h-9 flex items-end justify-center pb-1 border-b border-dashed" style={{ borderColor: palette.borderStrong }}>
                {idx === 0 && supervisorSignatureImg ? (
                  <img
                    src={supervisorSignatureImg}
                    alt="Podpis Opiekuna Naukowego"
                    className="max-h-8 w-auto object-contain mx-auto"
                  />
                ) : (
                  <span className="text-[8pt] italic opacity-60" style={{ color: palette.textMuted }}>
                    [Podpis elektroniczny]
                  </span>
                )}
              </div>
              <div className="pt-1.5 space-y-0.5">
                <div className="text-[9.5pt] font-bold leading-tight" style={{ color: palette.textMain }}>
                  {formatSupervisorName(sup)}
                </div>
                <div className="text-[8.5pt] font-semibold leading-tight" style={{ color: palette.primary }}>
                  {formatSupervisorRole(sup)}
                </div>
                <div className="text-[7.5pt] leading-tight" style={{ color: palette.textMuted }}>
                  {formatSupervisorAffiliation(sup, orgUnit)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="signature-block signatures-block w-full break-inside-avoid"
      style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
    >
      <div className={`grid items-end ${isLandscape ? 'gap-5' : 'gap-4'} text-center`} style={gridColsStyle}>
        {/* 1. Przewodniczący */}
        <div className="flex flex-col items-center text-center">
          <div
            className={`${isLandscape ? 'h-8' : 'h-10'} w-full border-b mb-1.5 flex items-end justify-center pb-0.5`}
            style={{
              borderColor: palette.borderStrong,
              borderBottomStyle: variant === 'minimal' ? 'solid' : 'dashed',
            }}
          >
            {chairpersonSignatureImg ? (
              <img
                src={chairpersonSignatureImg}
                alt="Podpis Przewodniczącego"
                className="max-h-8 w-auto object-contain"
              />
            ) : (
              <span className="text-[8pt] font-serif italic opacity-55" style={{ color: palette.textMuted }}>
                [Podpis elektroniczny]
              </span>
            )}
          </div>
          {chairpersonName && (
            <span className="text-[9.5pt] font-bold leading-tight" style={{ color: palette.textMain }}>
              {chairpersonName}
            </span>
          )}
          <span className="text-[8.5pt] font-semibold leading-tight" style={{ color: palette.primary }}>
            {chairpersonTitle}
          </span>
          {resolvedChairSub && (
            <span className="text-[7.5pt] leading-tight mt-0.5" style={{ color: palette.textMuted }}>
              {resolvedChairSub}
            </span>
          )}
        </div>

        {/* Opcjonalny medalion pośrodku (dla szablonu Gala w poziomie) */}
        {showSeal && (
          <div className="flex flex-col items-center justify-center">
            <ClubSealMedallion
              primary={palette.primary}
              accent={palette.accent}
              orgTag={orgTag}
              yearSlug={academicYear}
              size={isLandscape ? 66 : 74}
            />
          </div>
        )}

        {/* 2. Opiekunowie Naukowi */}
        {supervisorsToRender.map((sup, idx) => (
          <div key={idx} className="flex flex-col items-center text-center">
            <div
              className={`${isLandscape ? 'h-8' : 'h-10'} w-full border-b mb-1.5 flex items-end justify-center pb-0.5`}
              style={{
                borderColor: palette.borderStrong,
                borderBottomStyle: variant === 'minimal' ? 'solid' : 'dashed',
              }}
            >
              {idx === 0 && supervisorSignatureImg ? (
                <img
                  src={supervisorSignatureImg}
                  alt="Podpis Opiekuna Naukowego"
                  className="max-h-8 w-auto object-contain"
                />
              ) : (
                <span className="text-[8pt] font-serif italic opacity-55" style={{ color: palette.textMuted }}>
                  [Podpis elektroniczny]
                </span>
              )}
            </div>
            <span className="text-[9.5pt] font-bold leading-tight" style={{ color: palette.textMain }}>
              {formatSupervisorName(sup)}
            </span>
            <span className="text-[8.5pt] font-medium leading-tight mt-0.5" style={{ color: palette.primary }}>
              {formatSupervisorRole(sup)}
            </span>
            <span className="text-[7.5pt] leading-tight" style={{ color: palette.textMuted }}>
              {formatSupervisorAffiliation(sup, orgUnit)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── 6. GŁÓWNY KOMPONENT RENDERUJĄCY DYPLOM PRELEGENTA (5 KROJÓW × PION/POZIOM)
export function SpeakerDiplomaTemplate({
  member,
  presentationTopic = 'Wprowadzenie do problematyki badawczej i metodologii klinicznej',
  presentationDate = '2026-02-16',
  supervisors = [],
  academicYear = getCurrentAcademicYear(),
  docDate = new Date(),
  isEditing = false,
  onUpdateTopic = () => {},
  org = null,
  // Nowe parametry rozbudowanego generatora:
  templateId = 'classic',
  paletteId = 'classic_amber',
  orientation = 'portrait', // 'portrait' | 'landscape'
  speakerNameOverride = '',
  speakerAffiliationOverride = '',
  eventName = '',
  docNumberOverride = '',
  customClubLogo = '',
  customUniversityLogo = '',
  chairpersonName = '',
  chairpersonSignatureImg = '',
  supervisorSignatureImg = '',
}) {
  const { name: orgName, shortName: orgShortName, tag: orgTag, unit: orgUnit } = getOrgMetadata(org);
  const orgGenitive = formatOrgGenitive(orgName);
  const orgAffiliationSub = getOrgAffiliationSub(orgName);
  const activeSupervisors = getActiveSupervisors(supervisors, org);

  const palette = getSpeakerPalette(paletteId);
  const isLandscape = orientation === 'landscape';

  const generatedDocNum = generateDocumentNumber(
    'SPEAKER',
    member?.index || member?.indexNumber || '00000',
    academicYear,
    orgTag
  );
  const docNumber = (docNumberOverride && String(docNumberOverride).trim()) || generatedDocNum;

  const baseStudentName =
    member?.fullName ||
    `${member?.firstName || ''} ${member?.lastName || ''}`.trim() ||
    'Imię i Nazwisko Prelegenta';
  const speakerName = (speakerNameOverride && String(speakerNameOverride).trim()) || baseStudentName;

  const indexNumber = member?.index || member?.indexNumber || '';
  const hasCustomAffiliation = Boolean(speakerAffiliationOverride && String(speakerAffiliationOverride).trim());
  const speakerSubtitle = hasCustomAffiliation
    ? String(speakerAffiliationOverride).trim()
    : indexNumber
      ? `Nr Indeksu: ${indexNumber}`
      : '';

  const effectiveEventName =
    (eventName && String(eventName).trim()) ||
    `Oficjalne Seminarium Naukowe ${orgName}`;

  const formattedPresentationDate = presentationDate ? formatPolishDate(presentationDate) : formatPolishDate(docDate);
  const formattedIssueDate = formatPolishDate(docDate);
  const universityLogoSrc = customUniversityLogo || '/wskz-header.png';

  const renderEditableOrStaticTopic = (textStyle, quoteWrap = true) => {
    if (isEditing) {
      return (
        <textarea
          rows={isLandscape ? 2 : 3}
          value={presentationTopic}
          onChange={(e) => onUpdateTopic(e.target.value)}
          className="w-full p-2 bg-white/95 rounded-lg text-center focus:outline-none"
          style={{
            ...textStyle,
            border: `1.5px solid ${palette.accent}`,
            color: palette.textMain,
          }}
        />
      );
    }
    return (
      <p
        className="px-1 font-semibold"
        style={{
          ...textStyle,
          color: palette.textMain,
        }}
      >
        {quoteWrap ? `„${presentationTopic}”` : presentationTopic}
      </p>
    );
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // WARIANT 1: KLASYCZNY (DOMYŚLNY — DOTYCHCZASOWY UKŁAD 1:1 + OBSŁUGA POZIOMU)
  // ═══════════════════════════════════════════════════════════════════════════
  if (templateId === 'classic') {
    const isDefaultAmber = palette.id === 'classic_amber';
    const nameStyle = getAdaptiveNameStyle(speakerName, isLandscape, false);
    const topicStyle = getAdaptiveTopicStyle(presentationTopic, isLandscape, false);

    return (
      <div
        className="w-full flex-1 flex flex-col justify-between bg-white text-slate-900 font-sans select-text relative"
        style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
      >
        {/* ── STREFA 1 (GÓRNA): Nagłówek Uczelniany i Koła ── */}
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <DocumentStandardHeader
              org={org}
              docNumber={docNumber}
              docDate={docDate}
              docLabel="Nr"
              dateLabel="Data:"
              borderBottom={true}
              className={isDefaultAmber ? 'border-amber-300' : ''}
            />
          </div>
          {customClubLogo && (
            <img
              src={customClubLogo}
              alt="Logo Koła Naukowego"
              className={`${isLandscape ? 'h-10' : 'h-12'} w-auto object-contain shrink-0`}
            />
          )}
        </div>

        {/* ── STREFA 2 (ŚRODKOWA): Prestiżowy Środek Dyplomu ── */}
        <div
          className={`relative z-10 flex-grow flex flex-col justify-center text-center ${
            isLandscape ? 'my-1 space-y-1.5' : 'my-2 sm:my-3.5 space-y-3 sm:space-y-4'
          }`}
        >
          <div
            className={`inline-flex items-center justify-center ${
              isLandscape ? 'w-9 h-9' : 'w-12 h-12'
            } rounded-full mx-auto shadow-2xs`}
            style={{
              backgroundColor: palette.badgeBg,
              border: `1px solid ${palette.border}`,
              color: isDefaultAmber ? '#B45309' : palette.primary,
            }}
          >
            <Award size={isLandscape ? 20 : 26} />
          </div>

          <div>
            <span
              className="text-[9.5px] uppercase tracking-widest font-medium px-3.5 py-0.5 rounded-full"
              style={{
                backgroundColor: palette.badgeBg,
                color: palette.badgeText,
                border: `1px solid ${palette.borderStrong}`,
              }}
            >
              Certyfikat Wystąpienia Naukowego
            </span>
            <h1
              className={`${
                isLandscape ? 'text-xl mt-1' : 'text-2xl sm:text-3xl mt-2'
              } font-normal tracking-wide uppercase`}
              style={{ color: palette.textMain, textWrap: 'balance' }}
            >
              Dyplom Prelegenta
            </h1>
            <p className="text-[9.5px] text-slate-400 font-mono mt-0.5">
              Nr {docNumber} • Data wystąpienia: {formattedPresentationDate}
            </p>
          </div>

          <div className={isLandscape ? 'space-y-0.5 py-0.5' : 'space-y-1 py-1'}>
            <p className="text-[10px] uppercase tracking-widest font-normal" style={{ color: palette.textMuted }}>
              Niniejszy certyfikat otrzymuje
            </p>
            <h2
              className="font-medium tracking-wide inline-block pb-1 px-5"
              style={{
                ...nameStyle,
                fontSize: isLandscape ? (speakerName.length > 32 ? '15pt' : '18pt') : nameStyle.fontSize,
                color: palette.primary,
                borderBottom: `2px solid ${isDefaultAmber ? '#FBBF24' : palette.accent}`,
              }}
            >
              {speakerName}
            </h2>
            {speakerSubtitle && (
              <p className="text-[10px] font-mono" style={{ color: palette.textMuted }}>
                {speakerSubtitle}
              </p>
            )}
          </div>

          <div
            className={`${
              isLandscape ? 'max-w-2xl p-2.5 space-y-1' : 'max-w-lg p-3.5 sm:p-4 space-y-1.5'
            } w-full mx-auto rounded-2xl text-center shadow-2xs font-normal`}
            style={{
              backgroundColor: palette.cardBg,
              border: `1px solid ${palette.border}`,
            }}
          >
            <p
              className="text-[9.5px] font-medium uppercase tracking-wider"
              style={{ color: palette.badgeText }}
            >
              Za przygotowanie i wygłoszenie referatu naukowego pt.:
            </p>
            <div className="italic">
              {renderEditableOrStaticTopic({
                ...topicStyle,
                fontSize: isLandscape && presentationTopic.length > 100 ? '10.5pt' : topicStyle.fontSize,
              })}
            </div>
            <p className="text-[9.5px] mt-0.5 font-normal" style={{ color: palette.textMuted }}>
              w ramach: {effectiveEventName} ({academicYear})
            </p>
          </div>
        </div>

        {/* ── STREFA 3 (DOLNA): Podpisy i Stopka ── */}
        <div className={`relative z-10 mt-auto ${isLandscape ? 'pt-1 space-y-1' : 'pt-2 space-y-2'}`}>
          {chairpersonName || chairpersonSignatureImg || supervisorSignatureImg ? (
            <StyledSignaturesGrid
              activeSupervisors={activeSupervisors}
              orgShortName={orgShortName}
              orgName={orgName}
              orgUnit={orgUnit}
              chairpersonTitle="Przewodniczący Koła Naukowego"
              chairpersonName={chairpersonName}
              chairpersonSub={orgAffiliationSub}
              chairpersonSignatureImg={chairpersonSignatureImg}
              supervisorSignatureImg={supervisorSignatureImg}
              palette={palette}
              isLandscape={isLandscape}
              variant="line"
            />
          ) : (
            <DocumentSignaturesBlock
              activeSupervisors={activeSupervisors}
              orgShortName={orgShortName}
              orgName={orgName}
              orgUnit={orgUnit}
              chairpersonTitle="Przewodniczący Koła Naukowego"
              chairpersonSub={orgAffiliationSub}
              className={isLandscape ? 'pt-1.5' : 'pt-3 sm:pt-4'}
            />
          )}

          {!isLandscape && <DocumentStandardFooter org={org} docDate={docDate} />}
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WARIANT 2: SUPER ELEGANCKI (GALA / KONFERENCYJNY)
  // ═══════════════════════════════════════════════════════════════════════════
  if (templateId === 'gala') {
    const nameStyle = getAdaptiveNameStyle(speakerName, isLandscape, true);
    const topicStyle = getAdaptiveTopicStyle(presentationTopic, isLandscape, true);

    return (
      <div
        className="w-full h-full flex-1 relative overflow-hidden flex flex-col justify-between select-text"
        style={{
          backgroundColor: palette.surface,
          color: palette.textMain,
          padding: isLandscape ? '13mm 17mm' : '16mm 18mm',
          boxSizing: 'border-box',
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      >
        {/* Subtelny gilosz w tle */}
        <div
          className="absolute pointer-events-none flex items-center justify-center"
          style={{
            inset: isLandscape ? '10mm' : '25mm',
          }}
        >
          <GuillocheWatermark color={palette.primary} />
        </div>

        {/* Podwójna cienka ramka ozdobna */}
        <div
          className="absolute pointer-events-none"
          style={{
            inset: '7.5mm',
            border: `1.6px solid ${palette.accent}`,
          }}
        />
        <div
          className="absolute pointer-events-none"
          style={{
            inset: '10mm',
            border: `0.8px solid ${palette.primary}`,
            opacity: 0.45,
          }}
        />

        {/* 4 Narożniki geometryczno-filigranowe */}
        <div className="absolute" style={{ top: '6.5mm', left: '6.5mm' }}>
          <GalaCornerOrnament color={palette.accent} position="top-left" />
        </div>
        <div className="absolute" style={{ top: '6.5mm', right: '6.5mm' }}>
          <GalaCornerOrnament color={palette.accent} position="top-right" />
        </div>
        <div className="absolute" style={{ bottom: '6.5mm', right: '6.5mm' }}>
          <GalaCornerOrnament color={palette.accent} position="bottom-right" />
        </div>
        <div className="absolute" style={{ bottom: '6.5mm', left: '6.5mm' }}>
          <GalaCornerOrnament color={palette.accent} position="bottom-left" />
        </div>

        {/* GÓRA: Logotypy i afiliacja instytucjonalna */}
        <div className="relative z-10 text-center space-y-1.5">
          <div className="flex items-center justify-between gap-4 px-2">
            <img
              src={universityLogoSrc}
              alt="Uczelnia"
              className={`${isLandscape ? 'max-h-[11mm]' : 'max-h-[13mm]'} w-auto object-contain`}
            />
            {customClubLogo ? (
              <img
                src={customClubLogo}
                alt="Logo Koła"
                className={`${isLandscape ? 'max-h-[11mm]' : 'max-h-[13mm]'} w-auto object-contain`}
              />
            ) : (
              <div className="text-right">
                <span
                  className="text-[7.5pt] font-mono tracking-widest uppercase block"
                  style={{ color: palette.textMuted }}
                >
                  Sygnatura Aktu
                </span>
                <span className="text-[8.5pt] font-mono font-semibold" style={{ color: palette.primary }}>
                  {docNumber}
                </span>
              </div>
            )}
          </div>

          <div
            className="mx-auto w-2/3 border-b pt-1"
            style={{ borderColor: palette.border }}
          />
          <p
            className="text-[8.5pt] uppercase tracking-[0.22em] font-semibold pt-0.5"
            style={{ color: palette.primary }}
          >
            {orgName} • {orgUnit}
          </p>
        </div>

        {/* ŚRODEK: Uroczysta kompozycja szeryfowa */}
        <div
          className={`relative z-10 flex-1 flex flex-col items-center justify-center text-center ${
            isLandscape ? 'py-1.5 space-y-2' : 'py-4 space-y-4'
          }`}
        >
          <div className="space-y-1">
            <p
              className="text-[8pt] uppercase tracking-[0.32em] font-semibold"
              style={{ color: palette.accent }}
            >
              ✦ Honorowe Wyróżnienie Naukowe ✦
            </p>
            <h1
              className={isLandscape ? 'text-[23pt]' : 'text-[28pt]'}
              style={{
                fontFamily: "'Playfair Display', 'Cormorant Garamond', Georgia, serif",
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: palette.primary,
                lineHeight: 1.12,
                textWrap: 'balance',
              }}
            >
              DYPLOM PRELEGENTA
            </h1>
          </div>

          <p
            className="text-[9.5pt] italic"
            style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              color: palette.textMuted,
              fontSize: '11.5pt',
            }}
          >
            Niniejszym z najwyższym uznaniem poświadcza się, iż
          </p>

          <div className="space-y-1 max-w-[90%]">
            <h2
              className="font-bold px-6 pb-1.5 inline-block"
              style={{
                ...nameStyle,
                color: palette.textMain,
                borderBottom: `1.5px solid ${palette.accent}`,
              }}
            >
              {speakerName}
            </h2>
            {speakerSubtitle && (
              <p className="text-[8.5pt] tracking-wider uppercase font-sans" style={{ color: palette.textMuted }}>
                {speakerSubtitle}
              </p>
            )}
          </div>

          <div className={`${isLandscape ? 'max-w-[82%]' : 'max-w-[88%]'} w-full mx-auto space-y-1.5`}>
            <p
              className="text-[8.5pt] uppercase tracking-[0.18em] font-sans"
              style={{ color: palette.textMuted }}
            >
              wygłosił(a) wykład / referat naukowy zatytułowany
            </p>
            <div
              className={`${isLandscape ? 'py-2 px-5' : 'py-3.5 px-6'} rounded-lg mx-auto italic`}
              style={{
                backgroundColor: palette.cardBg,
                borderTop: `1px solid ${palette.accent}`,
                borderBottom: `1px solid ${palette.accent}`,
              }}
            >
              {renderEditableOrStaticTopic({
                ...topicStyle,
                fontSize: isLandscape ? topicStyle.fontSize : `calc(${topicStyle.fontSize} + 1pt)`,
              })}
            </div>
            <p className="text-[8.5pt] font-sans" style={{ color: palette.textMuted }}>
              {effectiveEventName} • Data wystąpienia: <strong style={{ color: palette.primary }}>{formattedPresentationDate}</strong> • Rok akad. {academicYear}
            </p>
          </div>

          {/* W pionie medalion pod sekcją tematu */}
          {!isLandscape && (
            <div className="pt-1">
              <ClubSealMedallion
                primary={palette.primary}
                accent={palette.accent}
                orgTag={orgTag}
                yearSlug={academicYear}
                size={76}
              />
            </div>
          )}
        </div>

        {/* DÓŁ: Podpisy + Medalion (w poziomie pośrodku podpisów) + Stopka */}
        <div className="relative z-10 space-y-2">
          <StyledSignaturesGrid
            activeSupervisors={activeSupervisors}
            orgShortName={orgShortName}
            orgName={orgName}
            orgUnit={orgUnit}
            chairpersonTitle="Przewodniczący Koła Naukowego"
            chairpersonName={chairpersonName}
            chairpersonSub={orgAffiliationSub}
            chairpersonSignatureImg={chairpersonSignatureImg}
            supervisorSignatureImg={supervisorSignatureImg}
            palette={palette}
            isLandscape={isLandscape}
            variant="line"
            showSeal={isLandscape}
            orgTag={orgTag}
            academicYear={academicYear}
          />

          <div
            className="flex items-center justify-between text-[7.5pt] pt-1.5 border-t font-sans"
            style={{ borderColor: palette.border, color: palette.textMuted }}
          >
            <span>Rejestr: {docNumber} • CRM {orgGenitive}</span>
            <span>Wrocław, {formattedIssueDate}</span>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WARIANT 3: AKADEMICKI (MINIMALISTYCZNY / UCZELNIANY — SWISS TYPOGRAPHIC GRID)
  // ═══════════════════════════════════════════════════════════════════════════
  if (templateId === 'academic') {
    const nameStyle = getAdaptiveNameStyle(speakerName, isLandscape, false);
    const topicStyle = getAdaptiveTopicStyle(presentationTopic, isLandscape, false);

    return (
      <div
        className="w-full h-full flex-1 relative overflow-hidden flex flex-col justify-between select-text"
        style={{
          backgroundColor: palette.surface,
          color: palette.textMain,
          fontFamily: "'Plus Jakarta Sans', 'Inter', Arial, sans-serif",
          boxSizing: 'border-box',
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      >
        {/* Górna architektoniczna listwa akcentująca */}
        <div className="w-full shrink-0">
          <div style={{ height: '4.5mm', backgroundColor: palette.primary }} />
          <div style={{ height: '1.2mm', backgroundColor: palette.accent }} />
        </div>

        <div
          className="flex-1 flex flex-col justify-between"
          style={{
            padding: isLandscape ? '9mm 16mm 9mm 16mm' : '13mm 18mm 12mm 18mm',
          }}
        >
          {/* GÓRNA SIATKA: Logotypy po lewej + Metadane Rejestru po prawej */}
          <div
            className="flex items-start justify-between gap-6 pb-3.5 border-b"
            style={{ borderColor: palette.border }}
          >
            <div className="space-y-1.5 max-w-[62%]">
              <div className="flex items-center gap-4">
                <img
                  src={universityLogoSrc}
                  alt="WSKZ"
                  className={`${isLandscape ? 'max-h-[11mm]' : 'max-h-[13mm]'} w-auto object-contain`}
                />
                {customClubLogo && (
                  <img
                    src={customClubLogo}
                    alt="Logo Koła"
                    className={`${isLandscape ? 'max-h-[11mm]' : 'max-h-[13mm]'} w-auto object-contain`}
                  />
                )}
              </div>
              <p
                className="text-[8pt] font-bold uppercase tracking-[0.14em] pt-0.5"
                style={{ color: palette.primary }}
              >
                {orgName}
              </p>
              <p className="text-[7.5pt] uppercase tracking-wider" style={{ color: palette.textMuted }}>
                {orgUnit}
              </p>
            </div>

            <div
              className="text-right rounded-lg px-3 py-2 shrink-0 space-y-0.5"
              style={{
                backgroundColor: palette.cardBg,
                border: `1px solid ${palette.border}`,
              }}
            >
              <div className="text-[7pt] uppercase tracking-widest font-semibold" style={{ color: palette.textMuted }}>
                Sygnatura Rejestru
              </div>
              <div className="text-[8.5pt] font-mono font-bold" style={{ color: palette.primary }}>
                {docNumber}
              </div>
              <div className="text-[7.5pt] font-mono" style={{ color: palette.textMuted }}>
                Rok akad. {academicYear}
              </div>
            </div>
          </div>

          {/* ŚRODEK: Czysta Siatka Typograficzna */}
          <div
            className={`flex-1 flex ${
              isLandscape ? 'flex-row items-center gap-8 py-3' : 'flex-col justify-center py-5 space-y-6'
            }`}
          >
            {/* Kolumna 1 (lub góra w pionie): Tytuł dokumentu + Prelegent */}
            <div className={isLandscape ? 'w-[44%] space-y-3 pr-4 border-r' : 'space-y-3'} style={isLandscape ? { borderColor: palette.border } : undefined}>
              <div className="inline-flex items-center gap-2">
                <span
                  className="inline-block w-6 h-[2px]"
                  style={{ backgroundColor: palette.accent }}
                />
                <span
                  className="text-[8pt] font-bold uppercase tracking-[0.22em]"
                  style={{ color: palette.accent }}
                >
                  Dokumentacja Wystąpienia
                </span>
              </div>

              <h1
                className={`${isLandscape ? 'text-[21pt]' : 'text-[25pt]'} font-bold tracking-tight uppercase`}
                style={{ color: palette.primary, lineHeight: 1.08 }}
              >
                Dyplom
                <br />
                Prelegenta
              </h1>

              <div className="pt-2 space-y-1">
                <p className="text-[8pt] uppercase tracking-widest font-medium" style={{ color: palette.textMuted }}>
                  Prelegent / Autor wystąpienia
                </p>
                <h2
                  className="font-bold tracking-tight"
                  style={{
                    ...nameStyle,
                    color: palette.textMain,
                  }}
                >
                  {speakerName}
                </h2>
                {speakerSubtitle && (
                  <p className="text-[8.5pt] font-mono font-medium" style={{ color: palette.primary }}>
                    {speakerSubtitle}
                  </p>
                )}
              </div>
            </div>

            {/* Kolumna 2 (lub dół w pionie): Strukturalny blok metadanych wystąpienia */}
            <div className={isLandscape ? 'w-[56%] space-y-3' : 'w-full space-y-4'}>
              <div
                className={`${isLandscape ? 'p-4' : 'p-5'} rounded-xl space-y-2`}
                style={{
                  backgroundColor: palette.cardBg,
                  borderLeft: `4px solid ${palette.primary}`,
                  borderTop: `1px solid ${palette.border}`,
                  borderRight: `1px solid ${palette.border}`,
                  borderBottom: `1px solid ${palette.border}`,
                }}
              >
                <span
                  className="text-[7.5pt] font-bold uppercase tracking-[0.18em] block"
                  style={{ color: palette.textMuted }}
                >
                  Tytuł wygłoszonego referatu / warsztatu
                </span>
                <div className="text-left">
                  {renderEditableOrStaticTopic(
                    { ...topicStyle, textAlign: isEditing ? 'center' : 'left' },
                    true
                  )}
                </div>
              </div>

              {/* Tabela metadanych: Data, Wydarzenie, Nr Rejestru */}
              <div
                className="grid grid-cols-3 gap-2.5 text-left"
              >
                <div className="p-2.5 rounded-lg" style={{ border: `1px solid ${palette.border}` }}>
                  <span className="text-[7pt] uppercase tracking-wider block" style={{ color: palette.textMuted }}>
                    Data wystąpienia
                  </span>
                  <span className="text-[8.5pt] font-bold font-mono mt-0.5 block" style={{ color: palette.textMain }}>
                    {formattedPresentationDate}
                  </span>
                </div>
                <div className="col-span-2 p-2.5 rounded-lg" style={{ border: `1px solid ${palette.border}` }}>
                  <span className="text-[7pt] uppercase tracking-wider block" style={{ color: palette.textMuted }}>
                    Wydarzenie / Posiedzenie naukowe
                  </span>
                  <span className="text-[8.5pt] font-semibold mt-0.5 block leading-snug" style={{ color: palette.textMain }}>
                    {effectiveEventName}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* DÓŁ: Uporządkowana sekcja podpisów i stopka */}
          <div className="space-y-2.5 pt-2">
            <StyledSignaturesGrid
              activeSupervisors={activeSupervisors}
              orgShortName={orgShortName}
              orgName={orgName}
              orgUnit={orgUnit}
              chairpersonTitle="Przewodniczący Koła Naukowego"
              chairpersonName={chairpersonName}
              chairpersonSub={orgAffiliationSub}
              chairpersonSignatureImg={chairpersonSignatureImg}
              supervisorSignatureImg={supervisorSignatureImg}
              palette={palette}
              isLandscape={isLandscape}
              variant="minimal"
            />
            <div
              className="flex items-center justify-between text-[7.5pt] pt-2 border-t"
              style={{ borderColor: palette.border, color: palette.textMuted }}
            >
              <span>Autentyczność potwierdzona w systemie CRM {orgGenitive}</span>
              <span>Data wydania: Wrocław, {formattedIssueDate}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WARIANT 4: STYLIZOWANY (NOWOCZESNY / REDAKCYJNY — ASYMETRYCZNY PANEL BOCZNY)
  // ═══════════════════════════════════════════════════════════════════════════
  if (templateId === 'editorial') {
    const nameStyle = getAdaptiveNameStyle(speakerName, isLandscape, true);
    const topicStyle = getAdaptiveTopicStyle(presentationTopic, isLandscape, false);

    return (
      <div
        className="w-full h-full flex-1 relative overflow-hidden flex flex-row select-text"
        style={{
          backgroundColor: palette.surface,
          color: palette.textMain,
          boxSizing: 'border-box',
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      >
        {/* ASYMETRYCZNY PASEK BOCZNY W KOLORZE PRZEWODNIM */}
        <aside
          className="h-full shrink-0 relative overflow-hidden flex flex-col justify-between"
          style={{
            width: isLandscape ? '66mm' : '54mm',
            backgroundColor: palette.primary,
            color: palette.sidebarText,
            padding: isLandscape ? '10mm 7mm' : '14mm 7mm',
            borderRight: `3px solid ${palette.accent}`,
          }}
        >
          {/* Geometryczny deseń liniowy na pasku bocznym */}
          <svg
            viewBox="0 0 120 360"
            fill="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none"
            style={{ opacity: 0.12 }}
          >
            <circle cx="0" cy="60" r="85" stroke={palette.accent} strokeWidth="1.2" />
            <circle cx="0" cy="60" r="115" stroke="#FFFFFF" strokeWidth="0.7" />
            <circle cx="120" cy="310" r="95" stroke={palette.accent} strokeWidth="1.2" />
            <line x1="16" y1="0" x2="16" y2="360" stroke="#FFFFFF" strokeWidth="0.5" strokeDasharray="3 4" />
          </svg>

          {/* Góra paska: Logo / Pieczęć */}
          <div className="relative z-10 space-y-3">
            {customClubLogo ? (
              <div className="bg-white/95 p-2 rounded-xl inline-block shadow-xs">
                <img src={customClubLogo} alt="Logo Koła" className="max-h-[13mm] w-auto object-contain" />
              </div>
            ) : (
              <ClubSealMedallion
                primary={palette.secondary}
                accent={palette.accent}
                orgTag={orgTag}
                yearSlug={academicYear}
                size={isLandscape ? 64 : 72}
              />
            )}

            <div className="space-y-1 pt-1">
              <div
                className="text-[7pt] uppercase tracking-[0.22em] font-semibold"
                style={{ color: palette.accentSoft }}
              >
                Organizator
              </div>
              <div className="text-[8.5pt] font-bold leading-snug uppercase tracking-wide">
                {orgName}
              </div>
              <div className="text-[7.5pt] leading-tight" style={{ color: palette.sidebarMuted }}>
                {orgUnit}
              </div>
            </div>
          </div>

          {/* Dół paska: Metadane wystąpienia */}
          <div className="relative z-10 space-y-2.5 text-[7.5pt]">
            <div className="pt-2 border-t border-white/20">
              <span className="uppercase tracking-widest block text-[6.5pt]" style={{ color: palette.accentSoft }}>
                Data wystąpienia
              </span>
              <span className="font-mono font-bold text-[8.5pt]">{formattedPresentationDate}</span>
            </div>
            <div className="pt-2 border-t border-white/20">
              <span className="uppercase tracking-widest block text-[6.5pt]" style={{ color: palette.accentSoft }}>
                Rok akademicki
              </span>
              <span className="font-mono font-semibold text-[8.5pt]">{academicYear}</span>
            </div>
            <div className="pt-2 border-t border-white/20">
              <span className="uppercase tracking-widest block text-[6.5pt]" style={{ color: palette.accentSoft }}>
                Nr Rejestru
              </span>
              <span className="font-mono text-[7.5pt] break-all">{docNumber}</span>
            </div>
          </div>
        </aside>

        {/* GŁÓWNA CZĘŚĆ REDAKCYJNA PO PRAWEJ */}
        <div
          className="flex-1 h-full flex flex-col justify-between min-w-0"
          style={{
            padding: isLandscape ? '10mm 14mm' : '14mm 14mm',
          }}
        >
          {/* Belka uczelni */}
          <div className="flex items-center justify-between gap-3 pb-2.5 border-b" style={{ borderColor: palette.border }}>
            <img
              src={universityLogoSrc}
              alt="WSKZ"
              className={`${isLandscape ? 'max-h-[10.5mm]' : 'max-h-[12mm]'} w-auto object-contain`}
            />
            <span
              className="text-[7.5pt] uppercase tracking-[0.2em] font-semibold px-2.5 py-0.5 rounded"
              style={{
                backgroundColor: palette.badgeBg,
                color: palette.badgeText,
              }}
            >
              Prelekcja Naukowa
            </span>
          </div>

          {/* Kontrast typograficzny: Szeryfowy tytuł + bezszeryfowa treść */}
          <div className={`flex-1 flex flex-col justify-center ${isLandscape ? 'space-y-2.5 py-2' : 'space-y-5 py-4'}`}>
            <div>
              <p
                className="text-[8pt] uppercase tracking-[0.25em] font-bold font-sans"
                style={{ color: palette.accent }}
              >
                Certyfikat Prelegenta
              </p>
              <h1
                className={isLandscape ? 'text-[23pt]' : 'text-[27pt]'}
                style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontWeight: 700,
                  color: palette.primary,
                  lineHeight: 1.1,
                }}
              >
                Dyplom Uznania
              </h1>
            </div>

            <div className="space-y-1">
              <p className="text-[8.5pt] uppercase tracking-widest font-sans" style={{ color: palette.textMuted }}>
                Przyznany dla
              </p>
              <h2
                className="font-bold"
                style={{
                  ...nameStyle,
                  color: palette.textMain,
                }}
              >
                {speakerName}
              </h2>
              {speakerSubtitle && (
                <p className="text-[8.5pt] font-mono font-sans" style={{ color: palette.textMuted }}>
                  {speakerSubtitle}
                </p>
              )}
            </div>

            {/* Wyeksponowany tytuł wystąpienia w cytacie redakcyjnym */}
            <div
              className={`relative rounded-r-xl ${isLandscape ? 'p-3.5 pl-5' : 'p-5 pl-6'}`}
              style={{
                backgroundColor: palette.cardBg,
                borderLeft: `4.5px solid ${palette.accent}`,
                borderTop: `1px solid ${palette.border}`,
                borderRight: `1px solid ${palette.border}`,
                borderBottom: `1px solid ${palette.border}`,
              }}
            >
              <span
                aria-hidden="true"
                className="absolute top-1 left-2 select-none leading-none"
                style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: isLandscape ? '24pt' : '30pt',
                  color: palette.accent,
                  opacity: 0.35,
                }}
              >
                „
              </span>
              <p
                className="text-[7.5pt] uppercase tracking-widest font-bold font-sans mb-1"
                style={{ color: palette.primary }}
              >
                Za przygotowanie i wygłoszenie wystąpienia:
              </p>
              <div className="text-left">
                {renderEditableOrStaticTopic(
                  { ...topicStyle, textAlign: isEditing ? 'center' : 'left' },
                  false
                )}
              </div>
              <p className="text-[8pt] font-sans mt-1.5" style={{ color: palette.textMuted }}>
                Wydarzenie: <strong style={{ color: palette.textMain }}>{effectiveEventName}</strong>
              </p>
            </div>
          </div>

          {/* Podpisy na dole prawej kolumny */}
          <div className="space-y-2 pt-1">
            <StyledSignaturesGrid
              activeSupervisors={activeSupervisors}
              orgShortName={orgShortName}
              orgName={orgName}
              orgUnit={orgUnit}
              chairpersonTitle="Przewodniczący Koła Naukowego"
              chairpersonName={chairpersonName}
              chairpersonSub={orgAffiliationSub}
              chairpersonSignatureImg={chairpersonSignatureImg}
              supervisorSignatureImg={supervisorSignatureImg}
              palette={palette}
              isLandscape={isLandscape}
              variant="line"
            />
            <div
              className="flex items-center justify-between text-[7pt] pt-1 border-t font-sans"
              style={{ borderColor: palette.border, color: palette.textMuted }}
            >
              <span>CRM {orgGenitive}</span>
              <span>Wrocław, {formattedIssueDate}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WARIANT 5: KOMPAKTOWY / FORMALNY (ZAŚWIADCZENIOWY — DOROBEK NAUKOWY)
  // ═══════════════════════════════════════════════════════════════════════════
  const nameStyle = getAdaptiveNameStyle(speakerName, isLandscape, false);
  const topicStyle = getAdaptiveTopicStyle(presentationTopic, isLandscape, false);

  return (
    <div
      className="w-full h-full flex-1 relative overflow-hidden flex flex-col justify-between select-text"
      style={{
        backgroundColor: palette.surface,
        color: palette.textMain,
        fontFamily: "'Inter', Arial, sans-serif",
        padding: isLandscape ? '10mm 16mm' : '14mm 18mm',
        boxSizing: 'border-box',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {/* 1. Nagłówek Instytucjonalny z miejscem na sygnaturę */}
      <div className="space-y-2.5">
        <div
          className="flex items-center justify-between gap-4 pb-3 border-b-2"
          style={{ borderColor: palette.primary }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={universityLogoSrc}
              alt="WSKZ"
              className={`${isLandscape ? 'max-h-[11mm]' : 'max-h-[13.5mm]'} w-auto object-contain`}
            />
            {customClubLogo && (
              <img
                src={customClubLogo}
                alt="Logo Koła"
                className={`${isLandscape ? 'max-h-[11mm]' : 'max-h-[13.5mm]'} w-auto object-contain`}
              />
            )}
          </div>

          <div className="text-right shrink-0">
            <div className="text-[7.5pt] font-semibold uppercase tracking-wider" style={{ color: palette.textMuted }}>
              Wrocław, dnia {formattedIssueDate}
            </div>
            <div
              className="inline-block mt-1 px-2.5 py-0.5 rounded font-mono text-[8pt] font-bold"
              style={{
                backgroundColor: palette.badgeBg,
                color: palette.primary,
                border: `1px solid ${palette.borderStrong}`,
              }}
            >
              L.dz. {docNumber}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[8pt]">
          <span className="font-bold uppercase tracking-wider" style={{ color: palette.primary }}>
            {orgName}
          </span>
          <span className="uppercase tracking-wider" style={{ color: palette.textMuted }}>
            {orgUnit}
          </span>
        </div>
      </div>

      {/* 2. Tytuł Urzędowy i Tabela Merytoryczna Dorobku */}
      <div className={`flex-1 flex flex-col justify-center ${isLandscape ? 'space-y-2.5 py-2' : 'space-y-4 py-4'}`}>
        <div className="text-center space-y-1">
          <h1
            className={`${isLandscape ? 'text-[15pt]' : 'text-[17.5pt]'} font-extrabold uppercase tracking-wide`}
            style={{ color: palette.primary, textWrap: 'balance' }}
          >
            Zaświadczenie o Wygłoszeniu Referatu Naukowego
          </h1>
          <p className="text-[8.5pt]" style={{ color: palette.textMuted }}>
            Dokument potwierdzający aktywność prelegencką do ewidencji dorobku naukowego i stypendialnego
          </p>
        </div>

        <p className="text-[9.5pt] leading-relaxed text-justify">
          Zarząd oraz Opiekun Naukowy <strong>{orgGenitive}</strong> działającego przy jednostce{' '}
          <strong>{orgUnit}</strong> niniejszym zaświadczają, że:
        </p>

        {/* Tabela specyfikacji merytorycznej wystąpienia */}
        <div
          className="rounded-lg overflow-hidden"
          style={{ border: `1px solid ${palette.borderStrong}` }}
        >
          <table className="w-full border-collapse text-left text-[9pt]">
            <tbody>
              <tr style={{ borderBottom: `1px solid ${palette.border}`, backgroundColor: palette.cardBg }}>
                <td
                  className={`${isLandscape ? 'py-1.5 px-3' : 'py-2.5 px-3.5'} font-bold w-[28%]`}
                  style={{ color: palette.primary, borderRight: `1px solid ${palette.border}` }}
                >
                  Prelegent / Autor:
                </td>
                <td className={`${isLandscape ? 'py-1.5 px-3' : 'py-2.5 px-3.5'} font-bold`} style={{ color: palette.textMain }}>
                  <span style={{ fontSize: isLandscape ? '11.5pt' : (nameStyle.fontSize === '24pt' ? '13pt' : '11.5pt') }}>
                    {speakerName}
                  </span>
                  {speakerSubtitle && (
                    <span className="ml-2 text-[8.5pt] font-mono font-normal" style={{ color: palette.textMuted }}>
                      ({speakerSubtitle})
                    </span>
                  )}
                </td>
              </tr>

              <tr style={{ borderBottom: `1px solid ${palette.border}` }}>
                <td
                  className={`${isLandscape ? 'py-1.5 px-3' : 'py-2.5 px-3.5'} font-bold align-top`}
                  style={{ color: palette.primary, borderRight: `1px solid ${palette.border}` }}
                >
                  Tytuł wystąpienia / referatu:
                </td>
                <td className={`${isLandscape ? 'py-1.5 px-3' : 'py-2.5 px-3.5'}`}>
                  {renderEditableOrStaticTopic(
                    {
                      ...topicStyle,
                      fontSize: presentationTopic.length > 160 ? '9.5pt' : '10.5pt',
                      textAlign: isEditing ? 'center' : 'left',
                    },
                    true
                  )}
                </td>
              </tr>

              <tr style={{ borderBottom: `1px solid ${palette.border}`, backgroundColor: palette.cardBg }}>
                <td
                  className={`${isLandscape ? 'py-1.5 px-3' : 'py-2 px-3.5'} font-bold`}
                  style={{ color: palette.primary, borderRight: `1px solid ${palette.border}` }}
                >
                  Nazwa wydarzenia:
                </td>
                <td className={`${isLandscape ? 'py-1.5 px-3' : 'py-2 px-3.5'} font-medium`} style={{ color: palette.textMain }}>
                  {effectiveEventName}
                </td>
              </tr>

              <tr>
                <td
                  className={`${isLandscape ? 'py-1.5 px-3' : 'py-2 px-3.5'} font-bold`}
                  style={{ color: palette.primary, borderRight: `1px solid ${palette.border}` }}
                >
                  Data realizacji i rok akad.:
                </td>
                <td className={`${isLandscape ? 'py-1.5 px-3' : 'py-2 px-3.5'} font-mono`} style={{ color: palette.textMain }}>
                  {formattedPresentationDate} • Rok akademicki {academicYear}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-[8.5pt] leading-snug" style={{ color: palette.textMuted }}>
          Wystąpienie miało charakter merytoryczny, zostało zrecenzowane i przyjęte do oficjalnego rejestru działalności naukowej Koła (sygn. {docNumber}). Zaświadczenie wydaje się w celu udokumentowania osiągnięć naukowych.
        </p>
      </div>

      {/* 3. Formalny blok podpisów w ramkach + weryfikacja */}
      <div className="space-y-2">
        <StyledSignaturesGrid
          activeSupervisors={activeSupervisors}
          orgShortName={orgShortName}
          orgName={orgName}
          orgUnit={orgUnit}
          chairpersonTitle="Przewodniczący Koła Naukowego"
          chairpersonName={chairpersonName}
          chairpersonSub={orgAffiliationSub}
          chairpersonSignatureImg={chairpersonSignatureImg}
          supervisorSignatureImg={supervisorSignatureImg}
          palette={palette}
          isLandscape={isLandscape}
          variant="boxed"
        />

        <div
          className="flex items-center justify-between text-[7.5pt] pt-1.5 border-t"
          style={{ borderColor: palette.border, color: palette.textMuted }}
        >
          <span>Autentyczność dokumentu potwierdzona w systemie CRM {orgGenitive}</span>
          <span>Sygnatura: {docNumber}</span>
        </div>
      </div>
    </div>
  );
}

// ─── 7. PANEL KONFIGURACJI DYPLOMU PRELEGENTA (SZABLONY, PALETY, PION/POZIOM) ─
export function SpeakerDiplomaConfigurator({
  templateId = 'classic',
  onChangeTemplate,
  paletteId = 'classic_amber',
  onChangePalette,
  orientation = 'portrait',
  onChangeOrientation,
  // Pola danych merytorycznych (nigdy nie resetują się przy zmianie szablonu/koloru/orientacji)
  legitimateMeetings = [],
  currentOrg = null,
  presentationTopic = '',
  onChangeTopic,
  presentationDate = '',
  onChangeDate,
  eventName = '',
  onChangeEventName,
  speakerNameOverride = '',
  onChangeSpeakerNameOverride,
  speakerAffiliationOverride = '',
  onChangeSpeakerAffiliationOverride,
  customClubLogo = '',
  onChangeCustomClubLogo,
  chairpersonName = '',
  onChangeChairpersonName,
  chairpersonSignatureImg = '',
  onChangeChairpersonSignatureImg,
  supervisorSignatureImg = '',
  onChangeSupervisorSignatureImg,
  compact = false,
}) {
  const [showBrandingPanel, setShowBrandingPanel] = useState(false);
  const logoInputRef = useRef(null);
  const chairSigInputRef = useRef(null);
  const supSigInputRef = useRef(null);

  const activePalette = getSpeakerPalette(paletteId);
  const isLandscape = orientation === 'landscape';

  const handleImageUpload = (e, callback) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
    const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

    if (!ALLOWED_IMAGE_TYPES.includes(String(file.type || '').toLowerCase())) {
      window.alert('Dozwolone są wyłącznie bezpieczne pliki graficzne PNG, JPG lub WebP (bez plików SVG).');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      window.alert('Wybrany plik przekracza maksymalny rozmiar 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(reader.result)) {
        callback?.(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  if (compact) {
    // Kompaktowy pasek przełączników do pełnoekranowego modala A4 oraz CertificateModal
    return (
      <div className="flex items-center gap-2 flex-wrap">
        {/* Pion / Poziom */}
        <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-300">
          <button
            type="button"
            onClick={() => onChangeOrientation?.('portrait')}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition ${
              orientation === 'portrait'
                ? 'bg-white text-indigo-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Orientacja pionowa A4 (210×297 mm)"
          >
            <RectangleVertical size={13} />
            <span>Pion</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeOrientation?.('landscape')}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition ${
              orientation === 'landscape'
                ? 'bg-white text-indigo-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Orientacja pozioma A4 (297×210 mm)"
          >
            <RectangleHorizontal size={13} />
            <span>Poziom</span>
          </button>
        </div>

        {/* Szybki wybór szablonu */}
        <select
          value={templateId}
          onChange={(e) => onChangeTemplate?.(e.target.value)}
          className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-800 cursor-pointer focus:outline-none focus:border-indigo-500"
          title="Wybierz krój szablonu dyplomu"
        >
          {SPEAKER_DIPLOMA_TEMPLATES.map((tpl) => (
            <option key={tpl.id} value={tpl.id}>
              Krój: {tpl.name} ({tpl.subtitle})
            </option>
          ))}
        </select>

        {/* Szybki wybór palety */}
        <div className="inline-flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg border border-slate-300">
          {SPEAKER_DIPLOMA_PALETTES.map((pal) => {
            const active = pal.id === paletteId;
            return (
              <button
                key={pal.id}
                type="button"
                onClick={() => onChangePalette?.(pal.id)}
                title={pal.name}
                className={`w-4 h-4 rounded-full cursor-pointer transition-transform flex items-center justify-center ${
                  active ? 'ring-2 ring-offset-1 ring-indigo-600 scale-110' : 'opacity-80 hover:opacity-100'
                }`}
                style={{
                  background: `linear-gradient(135deg, ${pal.primary} 55%, ${pal.accent} 55%)`,
                }}
              />
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-3 border-t border-slate-200/80">
      {/* ── 1. ORIENTACJA DOKUMENTU (PION / POZIOM) ── */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <RectangleHorizontal size={14} className="text-indigo-600" />
            <span>Orientacja wydruku A4:</span>
          </label>
          <span className="text-[10px] font-mono text-slate-500">
            {isLandscape ? '297 × 210 mm (Landscape)' : '210 × 297 mm (Portrait)'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChangeOrientation?.('portrait')}
            className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
              orientation === 'portrait'
                ? 'border-indigo-600 bg-indigo-50/80 text-indigo-950 ring-2 ring-indigo-500/20 shadow-2xs'
                : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-white hover:border-slate-300'
            }`}
          >
            <div
              className={`w-7 h-9 rounded border-2 flex items-center justify-center shrink-0 ${
                orientation === 'portrait'
                  ? 'border-indigo-600 bg-white text-indigo-700'
                  : 'border-slate-400 bg-white text-slate-400'
              }`}
            >
              <RectangleVertical size={15} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold leading-tight">Pionowa (Portrait)</div>
              <div className="text-[10px] text-slate-500 font-mono mt-0.5">A4 • 210 × 297 mm</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChangeOrientation?.('landscape')}
            className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
              orientation === 'landscape'
                ? 'border-indigo-600 bg-indigo-50/80 text-indigo-950 ring-2 ring-indigo-500/20 shadow-2xs'
                : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-white hover:border-slate-300'
            }`}
          >
            <div
              className={`w-9 h-7 rounded border-2 flex items-center justify-center shrink-0 ${
                orientation === 'landscape'
                  ? 'border-indigo-600 bg-white text-indigo-700'
                  : 'border-slate-400 bg-white text-slate-400'
              }`}
            >
              <RectangleHorizontal size={15} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold leading-tight">Pozioma (Landscape)</div>
              <div className="text-[10px] text-slate-500 font-mono mt-0.5">A4 • 297 × 210 mm</div>
            </div>
          </button>
        </div>
      </div>

      {/* ── 2. WYBÓR 5 GŁÓWNYCH KROJÓW (SZABLONÓW) Z MINIATURKAMI ── */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Layers size={14} className="text-amber-600" />
            <span>Krój szablonu dyplomu (5 wariantów):</span>
          </label>
          <span className="text-[10px] text-slate-400">Podgląd na żywo</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SPEAKER_DIPLOMA_TEMPLATES.map((tpl) => {
            const isSelected = tpl.id === templateId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onChangeTemplate?.(tpl.id)}
                className={`p-2.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer relative ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20 shadow-xs'
                    : 'border-slate-200 bg-white hover:bg-slate-50/80 hover:border-slate-300'
                }`}
              >
                <TemplateThumbnailSvg
                  templateId={tpl.id}
                  palette={activePalette}
                  isLandscape={isLandscape}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-900 truncate">{tpl.name}</span>
                    <span
                      className={`text-[9px] font-semibold px-1.5 py-0.2 rounded-full border shrink-0 ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {tpl.badge}
                    </span>
                  </div>
                  <div className="text-[10.5px] font-medium text-indigo-900/80 truncate">{tpl.subtitle}</div>
                  <div className="text-[9.5px] text-slate-500 leading-snug line-clamp-2 mt-0.5">
                    {tpl.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 3. PALETY KOLORYSTYCZNE (NIEZALEŻNE OD KROJU) ── */}
      <div>
        <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-1.5">
          <Palette size={14} className="text-purple-600" />
          <span>Paleta kolorystyczna (bezpieczna w druku):</span>
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {SPEAKER_DIPLOMA_PALETTES.map((pal) => {
            const isSelected = pal.id === paletteId;
            return (
              <button
                key={pal.id}
                type="button"
                onClick={() => onChangePalette?.(pal.id)}
                title={pal.name}
                className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/20 shadow-2xs'
                    : 'border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-full border border-slate-300 shrink-0 shadow-2xs flex items-center justify-center"
                  style={{
                    background: `linear-gradient(135deg, ${pal.primary} 52%, ${pal.accent} 52%)`,
                  }}
                >
                  {isSelected && <Check size={12} className="text-white drop-shadow" strokeWidth={3} />}
                </span>
                <span className="text-[10.5px] font-semibold text-slate-800 leading-tight truncate">
                  {pal.shortName}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 4. DANE MERYTORYCZNE WYSTĄPIENIA ── */}
      <div className="space-y-3 pt-2 border-t border-slate-200/80">
        {Array.isArray(legitimateMeetings) && legitimateMeetings.length > 0 && (
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Wypełnij ze zrealizowanego spotkania Koła (opcjonalnie):
            </label>
            <select
              onChange={(e) => {
                const m = legitimateMeetings.find(
                  (item) => item.code === e.target.value || item.id === e.target.value
                );
                if (m) {
                  onChangeTopic?.(m.title);
                  onChangeDate?.(m.date || m.dateFormatted);
                  if (m.speaker && m.speaker !== 'Prelegent / Zarząd Koła' && m.speaker !== 'Zarząd Koła') {
                    onChangeSpeakerNameOverride?.(m.speaker);
                  }
                }
              }}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-amber-500 font-sans"
            >
              <option value="">
                -- Wybierz z listy {legitimateMeetings.length} spotkań {currentOrg?.shortName || currentOrg?.name} --
              </option>
              {legitimateMeetings.map((m) => (
                <option key={m.code || m.id} value={m.code || m.id}>
                  [{m.code || m.id} • {m.dateFormatted || m.date}] {String(m.title || '').slice(0, 58)}
                  {String(m.title || '').length > 58 ? '...' : ''} {m.speaker ? `(${m.speaker})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">
                Imię, nazwisko / tytuł prelegenta:
              </label>
              {speakerNameOverride && (
                <button
                  type="button"
                  onClick={() => onChangeSpeakerNameOverride?.('')}
                  className="text-[10px] text-indigo-600 hover:underline cursor-pointer"
                  title="Przywróć nazwisko wybranego wyżej studenta"
                >
                  Z profilu studenta
                </button>
              )}
            </div>
            <input
              type="text"
              value={speakerNameOverride}
              onChange={(e) => onChangeSpeakerNameOverride?.(e.target.value)}
              placeholder="Domyślnie wybrany student (lub wpisz gościa)..."
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-500 font-sans"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Nr indeksu lub afiliacja pod nazwiskiem:
            </label>
            <input
              type="text"
              value={speakerAffiliationOverride}
              onChange={(e) => onChangeSpeakerAffiliationOverride?.(e.target.value)}
              placeholder="Domyślnie Nr Indeksu (lub np. WSKZ Wrocław)"
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-500 font-sans"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">
            Tytuł referatu / warsztatu naukowego (auto-dopasowanie rozmiaru):
          </label>
          <textarea
            rows={2}
            value={presentationTopic}
            onChange={(e) => onChangeTopic?.(e.target.value)}
            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-amber-500 font-sans resize-y"
            placeholder="Wpisz pełny temat wystąpienia lub warsztatu..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Nazwa wydarzenia / konferencji / seminarium:
            </label>
            <input
              type="text"
              value={eventName}
              onChange={(e) => onChangeEventName?.(e.target.value)}
              placeholder={`Oficjalne Seminarium Naukowe ${currentOrg?.name || 'SKN'}`}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-500 font-sans"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Data wystąpienia:
            </label>
            <input
              type="date"
              value={/^\d{4}-\d{2}-\d{2}$/.test(String(presentationDate || '')) ? presentationDate : ''}
              onChange={(e) => onChangeDate?.(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-500 font-mono"
            />
          </div>
        </div>
      </div>

      {/* ── 5. OPCJONALNE LOGOTYPY I SKANY PODPISÓW (TRWAŁE W STANIE) ── */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowBrandingPanel((v) => !v)}
          className="w-full px-3 py-2.5 flex items-center justify-between text-xs font-bold text-slate-700 hover:bg-slate-100/80 transition cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <PenTool size={13} className="text-indigo-600" />
            <span>Logotyp Koła i Podpisy na Dyplomie (opcjonalne)</span>
            {(customClubLogo || chairpersonName || chairpersonSignatureImg || supervisorSignatureImg) && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 text-[9.5px] font-semibold">
                Skonfigurowano
              </span>
            )}
          </span>
          {showBrandingPanel ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>

        {showBrandingPanel && (
          <div className="p-3 pt-2 border-t border-slate-200 bg-white space-y-3 text-xs">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">
                Imię i nazwisko Przewodniczącego Koła (nad podpisem):
              </label>
              <input
                type="text"
                value={chairpersonName}
                onChange={(e) => onChangeChairpersonName?.(e.target.value)}
                placeholder="np. Tomasz Bratkowski (puste = sam tytuł funkcji)"
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {/* Upload Logo Koła */}
              <div className="p-2 rounded-lg border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2">
                <div className="text-[10.5px] font-bold text-slate-700 flex items-center gap-1">
                  <ImageIcon size={12} className="text-indigo-600" />
                  <span>Logo Koła / Wydarzenia</span>
                </div>
                {customClubLogo ? (
                  <div className="flex items-center justify-between gap-1 bg-white p-1 rounded border border-slate-200">
                    <img src={customClubLogo} alt="Logo" className="h-7 w-auto object-contain" />
                    <button
                      type="button"
                      onClick={() => onChangeCustomClubLogo?.('')}
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                      title="Usuń wgrane logo"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="px-2 py-1.5 rounded bg-white hover:bg-indigo-50 border border-slate-300 text-[10.5px] font-semibold text-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Upload size={11} />
                    <span>Wgraj PNG/SVG</span>
                  </button>
                )}
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e, onChangeCustomClubLogo)}
                />
              </div>

              {/* Upload Podpis Przewodniczącego */}
              <div className="p-2 rounded-lg border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2">
                <div className="text-[10.5px] font-bold text-slate-700 flex items-center gap-1">
                  <PenTool size={12} className="text-indigo-600" />
                  <span>Podpis Przewodniczącego</span>
                </div>
                {chairpersonSignatureImg ? (
                  <div className="flex items-center justify-between gap-1 bg-white p-1 rounded border border-slate-200">
                    <img src={chairpersonSignatureImg} alt="Podpis" className="h-7 w-auto object-contain" />
                    <button
                      type="button"
                      onClick={() => onChangeChairpersonSignatureImg?.('')}
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                      title="Usuń podpis"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => chairSigInputRef.current?.click()}
                    className="px-2 py-1.5 rounded bg-white hover:bg-indigo-50 border border-slate-300 text-[10.5px] font-semibold text-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Upload size={11} />
                    <span>Wgraj podpis PNG</span>
                  </button>
                )}
                <input
                  ref={chairSigInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e, onChangeChairpersonSignatureImg)}
                />
              </div>

              {/* Upload Podpis Opiekuna */}
              <div className="p-2 rounded-lg border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2">
                <div className="text-[10.5px] font-bold text-slate-700 flex items-center gap-1">
                  <PenTool size={12} className="text-indigo-600" />
                  <span>Podpis Opiekuna</span>
                </div>
                {supervisorSignatureImg ? (
                  <div className="flex items-center justify-between gap-1 bg-white p-1 rounded border border-slate-200">
                    <img src={supervisorSignatureImg} alt="Podpis" className="h-7 w-auto object-contain" />
                    <button
                      type="button"
                      onClick={() => onChangeSupervisorSignatureImg?.('')}
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                      title="Usuń podpis"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => supSigInputRef.current?.click()}
                    className="px-2 py-1.5 rounded bg-white hover:bg-indigo-50 border border-slate-300 text-[10.5px] font-semibold text-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Upload size={11} />
                    <span>Wgraj podpis PNG</span>
                  </button>
                )}
                <input
                  ref={supSigInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e, onChangeSupervisorSignatureImg)}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SpeakerDiplomaTemplate;
