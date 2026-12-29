import { requireRole } from "@/lib/auth";
import { body, route } from "@/lib/http";
import { updateActive } from "@/lib/orders";
export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireRole("WASHER");
  return updateActive((await ctx.params).id, u.id, await body(req));
});
