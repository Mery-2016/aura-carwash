import { requireRole } from "@/lib/auth";
import { body, route, str } from "@/lib/http";
import { normalizePhone, startWalkIn, type StartInput } from "@/lib/orders";
export const POST = route(async (req) => {
  const u = await requireRole("WASHER");
  const b = await body(req);
  return startWalkIn(u.id, str(b.customer_name, "Имя", 80, false), b.customer_phone ? normalizePhone(b.customer_phone) : "", b as StartInput);
});
