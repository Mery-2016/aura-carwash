import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { route } from "@/lib/http";
import { boxesState, ORDER_SQL } from "@/lib/orders";
import { at, localDate } from "@/lib/time";
import type { Order } from "@/lib/types";
export const GET = route(async () => {
  await requireRole("ADMIN");
  const today = localDate();
  const [boxes, upcoming, departed, [totals]] = await Promise.all([
    boxesState(),
    q<Order>(`${ORDER_SQL} WHERE o.status='NEW' AND o.scheduled_at >= $1 AND o.scheduled_at < $2 ORDER BY o.scheduled_at`, [at(today), at(today, 1440)]),
    q<Order>(`${ORDER_SQL} WHERE o.status='COMPLETED' AND o.completed_at >= $1 ORDER BY o.completed_at DESC LIMIT 12`, [at(today)]),
    q("SELECT count(*)::int AS cars, COALESCE(sum(total_price),0)::int AS revenue FROM orders WHERE status='COMPLETED' AND completed_at >= $1", [at(today)]),
  ]);
  return { now: new Date(), boxes, upcoming, departed, totals };
});
