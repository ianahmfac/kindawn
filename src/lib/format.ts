export type FormatLocale = 'id' | 'en';

export function intlLocale(locale: FormatLocale): string {
  return locale === 'en' ? 'en-US' : 'id-ID';
}

export function formatNumber(
  value: number,
  locale: FormatLocale,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(intlLocale(locale), options).format(value);
}

/** Canonical stored weight is grams; display uses kilograms with 0.01 kg precision. */
export function formatWeight(grams: number, locale: FormatLocale): string {
  return `${formatNumber(grams / 1000, locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} kg`;
}

/** Canonical stored length/head circumference is millimetres; display uses centimetres. */
export function formatLength(millimetres: number, locale: FormatLocale): string {
  return `${formatNumber(millimetres / 10, locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} cm`;
}

export function formatVolume(millilitres: number, locale: FormatLocale): string {
  return `${formatNumber(millilitres, locale, { maximumFractionDigits: 0 })} ml`;
}

const DURATION_UNITS: Record<FormatLocale, { hour: string; minute: string; second: string }> = {
  id: { hour: 'j', minute: 'mnt', second: 'dtk' },
  en: { hour: 'h', minute: 'm', second: 's' },
};

/** Compact duration for timers and summaries. Whole seconds only; negative input clamps to 0. */
export function formatDuration(totalSeconds: number, locale: FormatLocale): string {
  const safeSeconds = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  const units = DURATION_UNITS[locale];

  if (hours > 0) {
    const hourPart = `${hours} ${units.hour}`;
    return minutes > 0 ? `${hourPart} ${minutes} ${units.minute}` : hourPart;
  }
  if (minutes > 0) {
    return `${minutes} ${units.minute}`;
  }
  return `${seconds} ${units.second}`;
}

export type DateInput = Date | string | number;

function toDate(value: DateInput): Date {
  return value instanceof Date ? value : new Date(value);
}

export function formatDate(
  value: DateInput,
  locale: FormatLocale,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
  timeZone?: string,
): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { ...options, timeZone }).format(
    toDate(value),
  );
}

export function formatTime(
  value: DateInput,
  locale: FormatLocale,
  timeZone?: string,
  options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' },
): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    hour: '2-digit',
    minute: '2-digit',
    ...options,
    timeZone,
  }).format(toDate(value));
}

/** Formats a 0..1 ratio as a localized percent; values outside 0..1 are clamped. */
export function formatPercent(ratio: number, locale: FormatLocale): string {
  const clamped = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
  return new Intl.NumberFormat(intlLocale(locale), {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(clamped);
}
