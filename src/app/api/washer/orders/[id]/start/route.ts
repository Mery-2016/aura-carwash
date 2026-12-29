import { requireRole } from "@/lib/auth";
import { body, route } from "@/lib/http";
import { startOrder, type StartInput } from "@/lib/orders";
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireRole("WASHER");
  return startOrder((await ctx.params).id, u.id, (await body(req)) as StartInput);
});
