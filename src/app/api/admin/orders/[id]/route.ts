import { requireRole } from "@/lib/auth";
import { emit } from "@/lib/bus";
import { tx } from "@/lib/db";
import { ApiError, body, route } from "@/lib/http";
import { getOrder } from "@/lib/orders";
export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireRole("ADMIN");
  const { id } = await ctx.params;
  const b = await body(req);
  await tx(async (run) => {
    const [o] = await run("SELECT status FROM orders WHERE id=$1 FOR UPDATE", [id]);
    if (!o) throw new ApiError(404, "Заказ не найден");
    if (o.status === "COMPLETED" || o.status === "CANCELLED") throw new ApiError(409, "Заказ закрыт, изменить его нельзя");
    if ("washer_id" in b) {
      if (b.washer_id) {
        const [w] = await run("SELECT 1 FROM users WHERE id=$1 AND role='WASHER' AND is_active", [String(b.washer_id)]);
        if (!w) throw new ApiError(400, "Мойщик не найден");
      } else if (o.status === "IN_PROGRESS") throw new ApiError(400, "У машины в боксе должен быть мойщик");
      await run("UPDATE orders SET washer_id=$2 WHERE id=$1", [id, b.washer_id || null]);
    }
    if ("status" in b) {
      if (b.status !== "CANCELLED") throw new ApiError(400, "Вручную заказ можно только отменить");
      await run("UPDATE orders SET status='CANCELLED' WHERE id=$1", [id]);
    }
  });
  emit({ type: "orders" });
  return getOrder(id);
});
