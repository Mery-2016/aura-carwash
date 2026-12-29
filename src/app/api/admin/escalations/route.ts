import { requireRole } from "@/lib/auth";
import { q } from "@/lib/db";
import { route } from "@/lib/http";
export const GET = route(async () => {
  await requireRole("ADMIN");
  return q("SELECT * FROM escalations ORDER BY status, created_at DESC LIMIT 200");
});
