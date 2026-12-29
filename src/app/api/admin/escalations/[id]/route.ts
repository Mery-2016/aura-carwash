import { answerEscalation } from "@/lib/ai";
import { requireRole } from "@/lib/auth";
import { body, route, str } from "@/lib/http";
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireRole("ADMIN");
  await answerEscalation((await ctx.params).id, str((await body(req)).answer, "Ответ", 2000, false));
});
