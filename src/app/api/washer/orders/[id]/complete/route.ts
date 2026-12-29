import { requireRole } from "@/lib/auth";
import { route } from "@/lib/http";
import { completeOrder } from "@/lib/orders";
export const POST = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireRole("WASHER");
  return completeOrder((await ctx.params).id, u.id);
});
