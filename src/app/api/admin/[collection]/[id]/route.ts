import { requireRole } from "@/lib/auth";
import { emit } from "@/lib/bus";
import { collection } from "@/lib/collections";
import { q } from "@/lib/db";
import { ApiError, body, route } from "@/lib/http";
type C = { params: Promise<{ collection: string; id: string }> };
export const PUT = route(async (req, ctx: C) => {
  await requireRole("ADMIN");
  const { collection: t, id } = await ctx.params;
  const b = await body(req);
  const fields = Object.entries(collection(t)).filter(([k]) => k in b);
  if (!fields.length) throw new ApiError(400, "Нечего менять");
  const [row] = await q(`UPDATE ${t} SET ${fields.map(([k], i) => `${k}=$${i + 2}`).join(",")} WHERE id=$1 RETURNING *`, [id, ...fields.map(([k, parse]) => parse(b[k]))]);
  if (!row) throw new ApiError(404, "Запись не найдена");
  emit({ type: "content" });
  return row;
});
/** История не страдает: название и цена услуги сохранены в каждом заказе */
export const DELETE = route(async (_req, ctx: C) => {
  await requireRole("ADMIN");
  const { collection: t, id } = await ctx.params;
  collection(t);
  await q(`DELETE FROM ${t} WHERE id=$1`, [id]);
  emit({ type: "content" });
});
