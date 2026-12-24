import { localeFor } from '../i18n/index';
import type { Coordinates, LocalizedName } from '../types';

export function toNumber(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  const cleaned = String(value ?? '').replace(/[^\d.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatNumber(value: unknown, language: string): string {
  return new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 0 }).format(toNumber(value));
}

export function formatDzd(value: unknown, language: string, currencyLabel = 'DZD'): string {
  return `${formatNumber(value, language)} ${currencyLabel}`;
}

export function formatDate(value: string | number | Date | null | undefined, language: string): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat(localeFor(language), { dateStyle: 'medium' }).format(date);
}

export function formatDateTime(value: string | number | Date | null | undefined, language: string): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat(localeFor(language), {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

export function formatShortMonth(monthKey: string | null | undefined, language: string): string {
  if (!monthKey) {
    return '';
  }
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat(localeFor(language), { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(date);
}

export function localizedName(name: LocalizedName | string | null | undefined, language: string): string {
  if (!name) {
    return '';
  }
  if (typeof name === 'string') {
    return name;
  }
  const value = name[language];
  if (typeof value === 'string') {
    return value;
  }
  return String(name.en || name.fr || name.ar || '');
}

export function digitsOnly(value: unknown): string {
  return String(value ?? '').replace(/[^\d]/g, '');
}

export function formatAmountInput(value: unknown, language: string): string {
  const digits = digitsOnly(value).slice(0, 9);
  if (!digits) {
    return '';
  }
  return formatNumber(Number(digits), language);
}

export function formatCoordinates(location: Coordinates | null | undefined): string {
  if (!location) {
    return '';
  }
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return '';
  }
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

export function formatBytes(bytes: unknown): string {
  const value = Number(bytes) || 0;
  if (value < 1024) {
    return `${value} B`;
  }
  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(0)} KB`;
  }
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}
