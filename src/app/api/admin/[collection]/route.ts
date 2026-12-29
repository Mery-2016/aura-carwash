import { requireRole } from "@/lib/auth";
import { emit } from "@/lib/bus";
import { collection } from "@/lib/collections";
import { q } from "@/lib/db";
import { body, route } from "@/lib/http";
type C = { params: Promise<{ collection: string }> };
export const GET = route(async (_req, ctx: C) => {
  await requireRole("ADMIN");
  const { collection: t } = await ctx.params;
  collection(t);
  return q(`SELECT * FROM ${t} ORDER BY sort_order, id`);
});
export const POST = route(async (req, ctx: C) => {
  await requireRole("ADMIN");
  const { collection: t } = await ctx.params;
  const b = await body(req);
  const fields = Object.entries(collection(t));
  const [row] = await q(
    `INSERT INTO ${t} (${fields.map(([k]) => k).join(",")}) VALUES (${fields.map((_, i) => `$${i + 1}`).join(",")}) RETURNING *`,
    fields.map(([k, parse]) => parse(b[k])),
  );
  emit({ type: "content" });
  return row;
});
