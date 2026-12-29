import { ApiError, int, str } from "./http";

/** Списки, которые владелец правит в админке. Имена таблиц и полей берутся только отсюда. */
const text = (label: string, max = 200, required = true) => (v: unknown) => str(v, label, max, required);
const image = (label: string) => (v: unknown) => {
  const s = str(v, label, 500, false);
  if (s && !/^(\/api\/photos\/[\w-]+|https:\/\/\S+)$/.test(s)) throw new ApiError(400, `«${label}»: загрузите файл`);
  return s;
};
const common = { is_active: (v: unknown) => v !== false, sort_order: (v: unknown) => int(v ?? 100, "Порядок", 0, 9999) };

export const COLLECTIONS: Record<string, Record<string, (v: unknown) => unknown>> = {
  services: {
    name: text("Название", 80),
    description: text("Описание", 300, false),
    price: (v) => int(v, "Цена", 0, 100_000_000),
    duration_minutes: (v) => int(v, "Длительность", 5, 780),
    ...common,
  },
  promotions: { title: text("Заголовок", 120), description: text("Условия", 600, false), image_url: image("Фото"), ...common },
  gallery: { title: text("Подпись", 120), before_url: image("Фото до"), after_url: image("Фото после"), ...common },
  reviews: { author: text("Имя", 80), car: text("Машина", 80, false), text: text("Отзыв", 600), ...common },
};

export function collection(name: string) {
  if (!Object.hasOwn(COLLECTIONS, name)) throw new ApiError(404, "Раздел не найден");
  return COLLECTIONS[name];
}
