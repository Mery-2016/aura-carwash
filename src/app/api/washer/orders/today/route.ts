import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { route } from "@/lib/http";
import { earnedToday, ORDER_SQL } from "@/lib/orders";
import { at, localDate } from "@/lib/time";
import type { Order } from "@/lib/types";
export const GET = route(async () => {
  const u = await requireRole("WASHER");
  const today = localDate();
  const [orders, busy, services, earned] = await Promise.all([
    q<Order>(
      `${ORDER_SQL} WHERE (o.status='IN_PROGRESS' AND o.washer_id=$1)
        OR (o.status='NEW' AND o.scheduled_at >= $2 AND o.scheduled_at < $3 AND (o.washer_id=$1 OR o.washer_id IS NULL))
        OR (o.status='COMPLETED' AND o.washer_id=$1 AND o.completed_at >= $2)
       ORDER BY COALESCE(o.scheduled_at, o.started_at)`,
      [u.id, at(today), at(today, 1440)],
    ),
    q("SELECT box_id FROM orders WHERE status='IN_PROGRESS'"),
    q("SELECT id, name, price, duration_minutes FROM services WHERE is_active ORDER BY sort_order, id"),
    earnedToday(u.id),
  ]);
  return { me: u, now: new Date(), orders, busy_boxes: busy.map((b) => b.box_id), services, earned };
});
