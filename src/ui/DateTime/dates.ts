import { locale, localeSettings } from "nsh";
import type { HourCycle } from "nsh/base";

export interface Day {
  year: number;
  month: number;
  day: number;
}

export interface MonthOf {
  year: number;
  month: number;
}

export interface Clock {
  hour: number;
  minute: number;
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, "0");
}

export function isoOf(year: number, month: number, day: number): string {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

export function parseIso(iso: string | null): Day | null {
  const match = iso === null ? null : /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match === null ? null : { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function todayIso(): string {
  const now = new Date();
  return isoOf(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function noonUtc(iso: string | null): number | null {
  const day = parseIso(iso);
  return day === null ? null : Date.UTC(day.year, day.month - 1, day.day, 12);
}

export function isoOfMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function shiftMonth(shown: MonthOf, by: number): MonthOf {
  const index = shown.year * 12 + shown.month - 1 + by;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function weeks(shown: MonthOf): (string | null)[][] {
  const lead = new Date(Date.UTC(shown.year, shown.month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(shown.year, shown.month, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day++) cells.push(isoOf(shown.year, shown.month, day));
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
}

function format(options: Intl.DateTimeFormatOptions, ms: number): string {
  return new Intl.DateTimeFormat(locale(), { ...options, timeZone: "UTC" }).format(ms);
}

export function dayTitle(iso: string): string {
  return format({ day: "numeric", month: "short", year: "numeric" }, noonUtc(iso) ?? 0);
}

export function monthTitle(shown: MonthOf): string {
  return format({ month: "long", year: "numeric" }, Date.UTC(shown.year, shown.month - 1, 1, 12));
}

export function monthNames(): string[] {
  return Array.from({ length: 12 }, (_, month) => format({ month: "long" }, Date.UTC(2023, month, 1, 12)));
}

export function weekdayNames(): string[] {
  return Array.from({ length: 7 }, (_, day) => format({ weekday: "short" }, Date.UTC(2023, 0, 1 + day, 12)).toUpperCase());
}

export function parseClock(text: string): Clock | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(text);
  if (match === null) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? { hour, minute } : null;
}

export function userHourCycle(): HourCycle {
  const cycle = localeSettings().hourCycle;
  return cycle === "h11" || cycle === "h12" ? "h12" : "h23";
}

export function hour12(hour: number): number {
  return hour % 12 === 0 ? 12 : hour % 12;
}

export function clockText(clock: Clock): string {
  return `${pad(clock.hour)}:${pad(clock.minute)}`;
}

export function clampClock(text: string, min: string | null | undefined, max: string | null | undefined): string {
  if (min && text < min) return min;
  if (max && text > max) return max;
  return text;
}

export function msOfClock(clock: Clock): number {
  const at = new Date();
  at.setHours(clock.hour, clock.minute, 0, 0);
  return at.getTime();
}

export function clockOfMs(ms: number): Clock {
  const at = new Date(ms);
  return { hour: at.getHours(), minute: at.getMinutes() };
}
