import { Mail, Video } from 'lucide-react';

/**
 * Odczytuje wybrane przez studenta kanały komunikacji z custom_fields.contact_channels
 * (z bezpiecznym fallbackiem na zgodaMailing dla starszych rekordów bez zapisanych kanałów).
 */
export function parseContactChannels(record, { fallbackEmailConsent = false } = {}) {
  const cf = record?.custom_fields && typeof record.custom_fields === 'object' ? record.custom_fields : {};
  const rawList = Array.isArray(cf.contact_channels)
    ? cf.contact_channels
    : Array.isArray(record?.contact_channels)
      ? record.contact_channels
      : null;
  const rawStr = typeof cf.contact_channels_raw === 'string'
    ? cf.contact_channels_raw
    : typeof record?.contact_channels_raw === 'string'
      ? record.contact_channels_raw
      : '';

  const hasExplicitChannels =
    cf.contact_channels_explicit === true ||
    (Array.isArray(rawList) && rawList.length > 0) ||
    Boolean(rawStr.trim());
  const normalizedJoined = (
    Array.isArray(rawList) && rawList.length > 0
      ? rawList.join(' | ')
      : rawStr
  ).toLowerCase();

  const whatsapp = hasExplicitChannels && /whatsapp|whats\s*app/.test(normalizedJoined);
  const email = hasExplicitChannels
    ? /e-?mail|mail/.test(normalizedJoined)
    : Boolean(fallbackEmailConsent);
  const video = hasExplicitChannels && /wideo|video|meet|teams|zoom|komunikator/.test(normalizedJoined);

  return { whatsapp, email, video, hasExplicitChannels };
}

function WhatsAppIcon({ size = 13 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  );
}

/**
 * Kompaktowy zestaw 3 symboli kanałów komunikacji:
 * WhatsApp | E-mail (koperta) | Komunikatory wideo (kamera)
 * Zielony = wyrażona zgoda, wyszarzony = brak zgody.
 */
export default function ContactChannelIcons({ record, fallbackEmailConsent = false }) {
  const { whatsapp, email, video } = parseContactChannels(record, { fallbackEmailConsent });

  const activeCls = 'bg-emerald-50 text-emerald-600 border-emerald-200';
  const inactiveCls = 'bg-slate-100/80 text-slate-300 border-slate-200/70';

  return (
    <div className="inline-flex items-center justify-center gap-1" aria-label="Kanały komunikacji">
      <span
        className={`inline-flex items-center justify-center w-6 h-6 rounded-md border transition-colors ${whatsapp ? activeCls : inactiveCls}`}
        title={whatsapp ? 'WhatsApp: Wyrażono zgodę' : 'WhatsApp: Brak zgody'}
      >
        <WhatsAppIcon size={13} />
      </span>
      <span
        className={`inline-flex items-center justify-center w-6 h-6 rounded-md border transition-colors ${email ? activeCls : inactiveCls}`}
        title={email ? 'E-mail: Wyrażono zgodę' : 'E-mail: Brak zgody'}
      >
        <Mail size={13} strokeWidth={2.2} />
      </span>
      <span
        className={`inline-flex items-center justify-center w-6 h-6 rounded-md border transition-colors ${video ? activeCls : inactiveCls}`}
        title={video ? 'Komunikatory wideo (Meet / Teams / Zoom): Wyrażono zgodę' : 'Komunikatory wideo: Brak zgody'}
      >
        <Video size={13} strokeWidth={2.2} />
      </span>
    </div>
  );
}
