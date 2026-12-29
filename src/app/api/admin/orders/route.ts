import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { ApiError, route } from "@/lib/http";
import { ORDER_SQL } from "@/lib/orders";
import { addDays, at, isDate, localDate } from "@/lib/time";

function range(p: URLSearchParams) {
  const today = localDate();
  const period = p.get("period") ?? "day";
  if (period === "day") return [today, today];
  if (period === "week") {
    const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
    return [addDays(today, -dow), addDays(today, 6 - dow)];
  }
  if (period === "month") {
    const [y, m] = today.split("-").map(Number);
    return [`${today.slice(0, 7)}-01`, new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)];
  }
  const from = p.get("from"), to = p.get("to");
  if (!isDate(from) || !isDate(to) || from > to) throw new ApiError(400, "Проверьте даты: начало не позже конца");
  return [from, to];
}
export const GET = route(async (req) => {
  await requireRole("ADMIN");
  const [from, to] = range(new URL(req.url).searchParams);
  // заказ относится ко дню, когда машину сделали, а до этого — ко дню записи
  const orders = await q(
    `${ORDER_SQL} WHERE COALESCE(o.completed_at, o.started_at, o.scheduled_at, o.created_at) >= $1 AND COALESCE(o.completed_at, o.started_at, o.scheduled_at, o.created_at) < $2
     ORDER BY COALESCE(o.completed_at, o.started_at, o.scheduled_at, o.created_at) DESC`,
    [at(from), at(to, 1440)],
  );
  return { from, to, orders };
});
