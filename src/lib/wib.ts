import { parseISO, startOfDay, endOfDay, addDays, subDays } from 'date-fns';
import { id } from 'date-fns/locale';
import { formatInTimeZone, toZonedTime, fromZonedTime } from 'date-fns-tz';

export const WIB_TIMEZONE = 'Asia/Jakarta';

export function nowWIB(): Date {
  return toZonedTime(new Date(), WIB_TIMEZONE);
}

export function toWIB(date: Date | string): Date {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return toZonedTime(d, WIB_TIMEZONE);
}

export function toUTC(date: Date): Date {
  return fromZonedTime(date, WIB_TIMEZONE);
}

export function formatWIB(date: Date | string, pattern: string = 'dd MMMM yyyy'): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return formatInTimeZone(d, WIB_TIMEZONE, pattern, { locale: id });
}

export function formatWIBTime(date: Date | string): string {
  return formatWIB(date, 'HH:mm');
}

export function formatWIBDateTime(date: Date | string): string {
  return formatWIB(date, 'dd MMMM yyyy HH:mm');
}

export function formatWIBDateOnly(date: Date | string): string {
  return formatWIB(date, 'dd MMMM yyyy');
}

export function formatWIBShort(date: Date | string): string {
  return formatWIB(date, 'dd/MM/yyyy');
}

export function startOfDayWIB(date: Date | string): Date {
  const d = typeof date === 'string' ? parseISO(date) : date;
  const wib = toZonedTime(d, WIB_TIMEZONE);
  return startOfDay(wib);
}

export function endOfDayWIB(date: Date | string): Date {
  const d = typeof date === 'string' ? parseISO(date) : date;
  const wib = toZonedTime(d, WIB_TIMEZONE);
  return endOfDay(wib);
}

export function addDaysWIB(date: Date | string, days: number): Date {
  const d = typeof date === 'string' ? parseISO(date) : date;
  const wib = toZonedTime(d, WIB_TIMEZONE);
  return addDays(wib, days);
}

export function subDaysWIB(date: Date | string, days: number): Date {
  const d = typeof date === 'string' ? parseISO(date) : date;
  const wib = toZonedTime(d, WIB_TIMEZONE);
  return subDays(wib, days);
}

export function isTodayWIB(date: Date | string): boolean {
  const d = typeof date === 'string' ? parseISO(date) : date;
  const today = nowWIB();
  return formatWIB(d, 'yyyy-MM-dd') === formatWIB(today, 'yyyy-MM-dd');
}

export function isPastWIB(date: Date | string): boolean {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return toUTC(d) < new Date();
}

export function isFutureWIB(date: Date | string): boolean {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return toUTC(d) > new Date();
}

export function parseWIBDate(input: string): Date | null {
  try {
    const [day, month, year] = input.split('/').map(Number);
    if (!day || !month || !year) return null;
    const date = new Date(year, month - 1, day);
    return fromZonedTime(date, WIB_TIMEZONE);
  } catch {
    return null;
  }
}

export function getCurrentPeriod(): string {
  const now = nowWIB();
  return formatWIB(now, 'yyyy-MM');
}

export function getPeriodDateRange(period: string): { start: Date; end: Date } {
  const [year, month] = period.split('-').map(Number);
  const start = fromZonedTime(new Date(year, month - 1, 1), WIB_TIMEZONE);
  const end = fromZonedTime(new Date(year, month, 0, 23, 59, 59), WIB_TIMEZONE);
  return { start, end };
}

export function formatPeriod(period: string): string {
  const [year, month] = period.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return formatInTimeZone(date, WIB_TIMEZONE, 'MMMM yyyy', { locale: id });
}

export function periodeWib(date: Date | string): string {
  return formatWIB(date, 'yyyy-MM');
}

export function tanggalWib(date: Date | string): string {
  return formatWIB(date, 'yyyy-MM-dd');
}
