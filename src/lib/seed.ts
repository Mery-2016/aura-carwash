import { randomBytes } from "node:crypto";
import type { Q } from "./db";
import { hashPassword } from "./password";

/** Заполняет пустую базу. Повторный запуск ничего не меняет. */
export async function seed(q: Q) {
  const done = await q("SELECT 1 FROM settings WHERE key = 'seeded'");
  if (done.length) return;

  await q("INSERT INTO settings VALUES ('session_secret', $1)", [randomBytes(32).toString("hex")]);
  for (const id of [1, 2, 3]) await q("INSERT INTO boxes VALUES ($1, $2)", [id, `Бокс ${id}`]);

  const services: [string, string, string, number, number][] = [
    ["body_wash", "Мойка кузова", "Бесконтактная и ручная фаза, диски, сушка кузова", 60000, 30],
    ["complex", "Комплекс: кузов и салон", "Кузов, пылесос, влажная уборка салона, стёкла", 120000, 60],
    ["interior_clean", "Химчистка салона", "Сиденья, потолок, ковры и пластик, затем сушка", 450000, 240],
    ["polishing", "Полировка кузова", "Убираем мелкие царапины и возвращаем блеск лаку", 700000, 360],
    ["engine_wash", "Мойка двигателя", "Подкапотное пространство вручную, с продувкой", 90000, 45],
  ];
  for (const [i, s] of services.entries())
    await q("INSERT INTO services (id,name,description,price,duration_minutes,sort_order) VALUES ($1,$2,$3,$4,$5,$6)", [...s, i + 1]);

  const content: Record<string, string> = {
    hero_title: "Чище, чем вы её купили",
    hero_subtitle: "Мойка и детейлинг на Чиланзаре. Записываетесь на точное время и не стоите в очереди.",
    hero_image: "",
    address: "Ташкент, Чиланзарский район",
    landmark: "",
    phone: "+998 00 000 00 00",
    yandex_url: "https://yandex.uz/maps/?text=Ташкент%2C%20Чиланзарский%20район",
    gis_url: "https://2gis.uz/tashkent/search/Чиланзарский%20район",
    telegram_url: "https://t.me/WashifyTashBot",
  };
  for (const [k, v] of Object.entries(content)) await q("INSERT INTO site_content (key,value) VALUES ($1,$2)", [k, v]);

  await q("INSERT INTO gallery (title) VALUES ('Комплексная мойка после дождливой недели')");
  const reviews = [
    ["Пример отзыва", "Chevrolet Malibu", "Записался с телефона, приехал к своему времени, бокс уже был свободен."],
    ["Пример отзыва", "Kia K5", "Оставил ключи и ушёл по делам. Через час забрал чистую машину."],
    ["Пример отзыва", "BYD Song Plus", "После химчистки в салоне больше не пахнет кофе, который я пролил летом."],
  ];
  for (const [i, r] of reviews.entries()) await q("INSERT INTO reviews (author,car,text,sort_order) VALUES ($1,$2,$3,$4)", [...r, i + 1]);

  const env = process.env;
  await q("INSERT INTO users (login,password_hash,role,full_name) VALUES ($1,$2,'ADMIN','Владелец')", [
    (env.ADMIN_LOGIN || "admin").toLowerCase(),
    await hashPassword(env.ADMIN_PASSWORD || "aura-admin-2026"),
  ]);
  const [w] = await q("INSERT INTO users (login,password_hash,role,full_name) VALUES ($1,$2,'WASHER','Азиз Каримов') RETURNING id", [
    (env.WASHER_LOGIN || "aziz").toLowerCase(),
    await hashPassword(env.WASHER_PASSWORD || "aura-aziz-2026"),
  ]);
  await q("INSERT INTO washer_profiles VALUES ($1,'PERCENT',30)", [w.id]);
  await q("INSERT INTO settings VALUES ('seeded','1')");
}
