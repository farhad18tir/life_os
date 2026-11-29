export type AppLanguage = 'en' | 'de' | 'fa';
export type NumberFormat = 'western' | 'persian';
export type CalendarSystem = 'gregorian' | 'jalali';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function formatDigits(value: string | number, format: NumberFormat = 'western'): string {
  const str = String(value);
  if (format !== 'persian') return str;
  return str.replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] || d);
}

export function formatNumber(
  num: number,
  lang: AppLanguage,
  numberFormat: NumberFormat = 'western'
): string {
  const locale = lang === 'de' ? 'de-DE' : lang === 'fa' ? 'fa-IR' : 'en-US';
  if (numberFormat === 'persian') {
    return new Intl.NumberFormat('fa-IR').format(num);
  }
  if (lang === 'fa') {
    return new Intl.NumberFormat('en-US').format(num);
  }
  return new Intl.NumberFormat(locale).format(num);
}

export function formatDateLocalized(
  dateStr: string | undefined | null,
  lang: AppLanguage,
  calendarSystem: CalendarSystem = 'gregorian',
  numberFormat: NumberFormat = 'western'
): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr);
  if (Number.isNaN(parsed.getTime())) return formatDigits(dateStr, numberFormat);

  let locale = 'en-US';
  if (lang === 'de') locale = 'de-DE';
  if (lang === 'fa') {
    locale = calendarSystem === 'jalali' ? 'fa-IR-u-ca-persian' : 'fa-IR-u-ca-gregory';
  } else if (calendarSystem === 'jalali') {
    locale = 'en-US-u-ca-persian';
  }

  const formatted = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsed);

  if (numberFormat === 'western') {
    return formatted.replace(/[۰-۹]/g, (ch) => String(PERSIAN_DIGITS.indexOf(ch)));
  }
  return formatDigits(formatted, numberFormat);
}
