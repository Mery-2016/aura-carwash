export const sum = (n: number) => `${n.toLocaleString("ru-RU").replace(/\s/g, "\u00a0")}\u00a0сум`;

export function duration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h && `${h}\u00a0ч`, m && `${m}\u00a0мин`].filter(Boolean).join(" ") || "0\u00a0мин";
}

export function plural(n: number, one: string, few: string, many: string) {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
}

export const SOURCE: Record<string, string> = { WEBSITE: "Сайт", WEB_CHAT: "Чат на сайте", TELEGRAM: "Telegram", WALK_IN: "Без записи" };
export const STATUS: Record<string, string> = { NEW: "Ожидает", IN_PROGRESS: "В работе", COMPLETED: "Готово", CANCELLED: "Отменён" };
export const LOCATION: Record<string, string> = { WAITING_IN_CAR: "Ждёт в машине", LEFT_KEYS: "Оставил ключи" };
