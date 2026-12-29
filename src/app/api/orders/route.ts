import { body, limit, route, str } from "@/lib/http";
import { createBooking } from "@/lib/orders";
export const POST = route(async (req) => {
  limit(req, "booking", 10, 10 * 60_000);
  const b = await body(req);
  const o = await createBooking({ name: str(b.customer_name, "Имя", 80), phone: b.customer_phone, serviceIds: b.service_ids, scheduledAt: b.scheduled_at, source: "WEBSITE" });
  return { id: o.id, scheduled_at: o.scheduled_at, total_price: o.total_price, services: o.services };
});
