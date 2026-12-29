/** Мойка живёт по времени Ташкента: UTC+5 без перехода на летнее время. */
export const OPEN_HOUR = 8;
export const CLOSE_HOUR = 21;
export const BOX_COUNT = 3;
const OFFSET = 5 * 3600_000;
const TZ = "Asia/Tashkent";

export function isDate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}

/** "2026-01-31" по Ташкенту */
export const localDate = (d: Date = new Date()) => new Date(d.getTime() + OFFSET).toISOString().slice(0, 10);
export const at = (date: string, minutes = 0) => new Date(Date.parse(`${date}T00:00:00+05:00`) + minutes * 60_000);
export const addDays = (date: string, n: number) => localDate(at(date, n * 1440));

export const fmtTime = (d: Date | string) =>
  new Date(d).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
export const fmtDay = (d: Date | string) =>
  new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: TZ });
export function fmtWhen(d: Date | string) {
  const day = localDate(new Date(d));
  const today = localDate();
  const label = day === today ? "сегодня" : day === addDays(today, 1) ? "завтра" : fmtDay(d);
  return `${label} в ${fmtTime(d)}`;
}
