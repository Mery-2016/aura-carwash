import { emit } from "./bus";
import { q, tx, type Q } from "./db";
import { ApiError } from "./http";
import { sum } from "./format";
import { notifyOwner } from "./telegram";
import { addDays, at, BOX_COUNT, CLOSE_HOUR, fmtWhen, isDate, localDate, OPEN_HOUR } from "./time";
import type { Order } from "./types";

const STEP = 30;
export const BOOKING_DAYS = 14;

export const ORDER_SQL = `
  SELECT o.*, u.full_name AS washer_name,
    COALESCE((SELECT json_agg(json_build_object('service_id', s.service_id, 'name', s.name_at_time, 'price', s.price_at_time) ORDER BY s.price_at_time DESC, s.name_at_time)
      FROM order_services s WHERE s.order_id = o.id), '[]'::json) AS services
  FROM orders o LEFT JOIN users u ON u.id = o.washer_id`;

export function normalizePhone(v: unknown): string {
  let d = String(v ?? "").replace(/\D/g, "");
  if (d.length === 9) d = `998${d}`;
  if (d.length < 11 || d.length > 15 || (d.startsWith("998") && d.length !== 12)) throw new ApiError(400, "Проверьте номер телефона: +998 и ещё 9 цифр");
  return `+${d}`;
}

/** Занятые интервалы: будущие записи и машины, которые сейчас в боксах. */
async function busyIntervals(run: Q, date: string) {
  const rows = await run(
    `SELECT status, COALESCE(started_at, scheduled_at) AS s, duration_minutes AS d FROM orders
     WHERE (status = 'NEW' AND scheduled_at >= $1 AND scheduled_at < $2) OR status = 'IN_PROGRESS'`,
    [at(date), at(date, 1440)],
  );
  const now = Date.now();
  return rows.map((r) => {
    const start = new Date(r.s).getTime();
    const end = start + r.d * 60_000;
    // мойка затянулась: считаем бокс занятым ещё полчаса
    return { start, end: r.status === "IN_PROGRESS" ? Math.max(end, now + STEP * 60_000) : end };
  });
}

function fits(busy: { start: number; end: number }[], start: number, minutes: number) {
  const end = start + minutes * 60_000;
  const inside = busy.filter((b) => b.start < end && b.end > start);
  // занятость растёт только в моменты начала, поэтому достаточно проверить их
  return [start, ...inside.map((b) => b.start).filter((t) => t > start)].every(
    (t) => inside.filter((b) => b.start <= t && b.end > t).length < BOX_COUNT,
  );
}

export async function freeSlots(date: string, minutes: number, run: Q = q): Promise<Date[]> {
  const today = localDate();
  if (!isDate(date) || date < today || date > addDays(today, BOOKING_DAYS - 1)) return [];
  const busy = await busyIntervals(run, date);
  const out: Date[] = [];
  for (let m = OPEN_HOUR * 60; m + minutes <= CLOSE_HOUR * 60; m += STEP) {
    const t = at(date, m);
    if (t.getTime() > Date.now() && fits(busy, t.getTime(), minutes)) out.push(t);
  }
  return out;
}

export async function nextFreeSlot(minutes = 30): Promise<Date | null> {
  const today = localDate();
  for (let i = 0; i < 3; i++) {
    const [first] = await freeSlots(addDays(today, i), minutes);
    if (first) return first;
  }
  return null;
}

async function pickServices(run: Q, ids: unknown) {
  if (!Array.isArray(ids) || !ids.length) throw new ApiError(400, "Выберите хотя бы одну услугу");
  const unique = [...new Set(ids.map(String))];
  const rows = await run("SELECT id, name, price, duration_minutes FROM services WHERE id = ANY($1::text[]) AND is_active", [unique]);
  if (rows.length !== unique.length) throw new ApiError(400, "Одна из услуг больше не доступна. Обновите список");
  return rows;
}

const insertService = (run: Q, orderId: string, s: Record<string, any>) =>
  run("INSERT INTO order_services VALUES ($1,$2,$3,$4,$5)", [orderId, s.id, s.name, s.price, s.duration_minutes]);

async function recalc(run: Q, orderId: string) {
  await run(
    `UPDATE orders SET (total_price, duration_minutes) =
       (SELECT COALESCE(sum(price_at_time),0)::int, COALESCE(sum(duration_at_time),0)::int FROM order_services WHERE order_id = $1)
     WHERE id = $1`,
    [orderId],
  );
}

/** Услуги, которые уже были в заказе, сохраняют цену, названную клиенту при записи. */
async function setServices(run: Q, orderId: string, ids: unknown) {
  if (!Array.isArray(ids) || !ids.length) throw new ApiError(400, "Отметьте хотя бы одну процедуру");
  const want = [...new Set(ids.map(String))];
  const have = (await run("SELECT service_id FROM order_services WHERE order_id = $1", [orderId])).map((r) => r.service_id);
  await run("DELETE FROM order_services WHERE order_id = $1 AND NOT service_id = ANY($2::text[])", [orderId, want]);
  const added = want.filter((id) => !have.includes(id));
  if (added.length) for (const s of await pickServices(run, added)) await insertService(run, orderId, s);
  await recalc(run, orderId);
}

export async function getOrder(id: string, run: Q = q): Promise<Order> {
  const [o] = await run<Order>(`${ORDER_SQL} WHERE o.id = $1`, [id]);
  if (!o) throw new ApiError(404, "Заказ не найден");
  return o;
}

export async function createBooking(input: { name: string; phone: unknown; serviceIds: unknown; scheduledAt: unknown; source: "WEBSITE" | "WEB_CHAT" | "TELEGRAM" }) {
  const phone = normalizePhone(input.phone);
  const when = new Date(String(input.scheduledAt));
  if (Number.isNaN(when.getTime())) throw new ApiError(400, "Выберите время");

  const order = await tx(async (run) => {
    // записи создаются строго по очереди, иначе двое могут занять последнее место
    await run("SELECT pg_advisory_xact_lock(7001)");
    const services = await pickServices(run, input.serviceIds);
    const minutes = services.reduce((n, s) => n + s.duration_minutes, 0);
    const slots = await freeSlots(localDate(when), minutes, run);
    if (!slots.some((s) => s.getTime() === when.getTime())) throw new ApiError(409, "Это время уже занято. Выберите другое");
    const [o] = await run(
      "INSERT INTO orders (customer_name, customer_phone, scheduled_at, source) VALUES ($1,$2,$3,$4) RETURNING id",
      [input.name, phone, when, input.source],
    );
    for (const s of services) await insertService(run, o.id, s);
    await recalc(run, o.id);
    return getOrder(o.id, run);
  });

  emit({ type: "orders" });
  void notifyOwner(`Новая запись: ${fmtWhen(when)}\n${order.customer_name}, ${phone}\n${order.services.map((s) => s.name).join(", ")}\n${sum(order.total_price)}`);
  return order;
}

export type StartInput = { box_id: number; service_ids: unknown; client_location: unknown; car_photo_url: unknown };

async function start(run: Q, orderId: string, washerId: string, i: StartInput) {
  if (![1, 2, 3].includes(i.box_id)) throw new ApiError(400, "Выберите бокс");
  if (i.client_location !== "WAITING_IN_CAR" && i.client_location !== "LEFT_KEYS") throw new ApiError(400, "Отметьте, где клиент");
  const photo = typeof i.car_photo_url === "string" && /^\/api\/photos\/[\w-]+$/.test(i.car_photo_url) ? i.car_photo_url : null;
  if (!photo) throw new ApiError(400, "Сфотографируйте машину");
  await setServices(run, orderId, i.service_ids);
  // уникальные индексы не дадут занять бокс или мойщика дважды
  await run(
    `UPDATE orders SET status='IN_PROGRESS', washer_id=$2, box_id=$3, client_location=$4, car_photo_url=$5, started_at=now() WHERE id=$1`,
    [orderId, washerId, i.box_id, i.client_location, photo],
  );
}

export async function startOrder(orderId: string, washerId: string, input: StartInput) {
  await tx(async (run) => {
    const [o] = await run("SELECT status, washer_id FROM orders WHERE id=$1 FOR UPDATE", [orderId]);
    if (!o || (o.washer_id && o.washer_id !== washerId)) throw new ApiError(404, "Заказ не найден или назначен другому мойщику");
    if (o.status !== "NEW") throw new ApiError(409, "Этот заказ уже взяли в работу или отменили");
    await start(run, orderId, washerId, input);
  });
  emit({ type: "orders" });
  return getOrder(orderId);
}

export async function startWalkIn(washerId: string, name: string, phone: string, input: StartInput) {
  const id = await tx(async (run) => {
    const [o] = await run("INSERT INTO orders (customer_name, customer_phone, source, washer_id) VALUES ($1,$2,'WALK_IN',$3) RETURNING id", [name || "Клиент без записи", phone, washerId]);
    await start(run, o.id, washerId, input);
    return o.id as string;
  });
  emit({ type: "orders" });
  return getOrder(id);
}

async function ownActive(run: Q, orderId: string, washerId: string) {
  const [o] = await run("SELECT * FROM orders WHERE id=$1 AND washer_id=$2 FOR UPDATE", [orderId, washerId]);
  if (!o) throw new ApiError(404, "Заказ не найден");
  if (o.status !== "IN_PROGRESS") throw new ApiError(409, "Заказ уже закрыт");
  return o;
}

export async function updateActive(orderId: string, washerId: string, input: { service_ids?: unknown; client_location?: unknown }) {
  await tx(async (run) => {
    await ownActive(run, orderId, washerId);
    if (input.service_ids !== undefined) await setServices(run, orderId, input.service_ids);
    if (input.client_location === "WAITING_IN_CAR" || input.client_location === "LEFT_KEYS")
      await run("UPDATE orders SET client_location=$2 WHERE id=$1", [orderId, input.client_location]);
  });
  emit({ type: "orders" });
  return getOrder(orderId);
}

export async function completeOrder(orderId: string, washerId: string) {
  const done = await tx(async (run) => {
    const o = await ownActive(run, orderId, washerId);
    const [p] = await run("SELECT salary_type, salary_value FROM washer_profiles WHERE user_id=$1", [washerId]);
    const earnings = p.salary_type === "PERCENT" ? Math.round((o.total_price * p.salary_value) / 100) : p.salary_value;
    await run("UPDATE orders SET status='COMPLETED', completed_at=now(), washer_earnings=$2 WHERE id=$1", [orderId, earnings]);
    return { box: o.box_id as number, earnings: earnings as number };
  });
  const [u] = await q("SELECT full_name FROM users WHERE id=$1", [washerId]);
  emit({ type: "completed", box: done.box, washer: u.full_name, earnings: done.earnings, at: new Date().toISOString() });
  emit({ type: "orders" });
  return { earnings: done.earnings, today: await earnedToday(washerId) };
}

export async function earnedToday(washerId: string) {
  const [r] = await q(
    "SELECT COALESCE(sum(washer_earnings),0)::int AS sum, count(*)::int AS cars FROM orders WHERE washer_id=$1 AND status='COMPLETED' AND completed_at >= $2",
    [washerId, at(localDate())],
  );
  return r as { sum: number; cars: number };
}

export async function boxesState() {
  const [boxes, active] = await Promise.all([
    q<{ id: number; name: string }>("SELECT id, name FROM boxes ORDER BY id"),
    q<Order>(`${ORDER_SQL} WHERE o.status='IN_PROGRESS'`),
  ]);
  return boxes.map((b) => ({ ...b, order: active.find((o) => o.box_id === b.id) ?? null }));
}
