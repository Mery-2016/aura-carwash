import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { ApiError, route } from "@/lib/http";
export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const [p] = await q("SELECT * FROM photos WHERE id=$1", [(await ctx.params).id]);
  if (!p) throw new ApiError(404, "Фото не найдено");
  if (!p.is_public) {
    const u = await getUser();
    const mine = u?.role === "WASHER" && (p.uploaded_by === u.id || (await q("SELECT 1 FROM orders WHERE washer_id=$1 AND car_photo_url=$2", [u.id, `/api/photos/${p.id}`])).length > 0);
    if (u?.role !== "ADMIN" && !mine) throw new ApiError(404, "Фото не найдено");
  }
  return new Response(new Uint8Array(p.data), {
    headers: { "content-type": p.mime, "x-content-type-options": "nosniff", "cache-control": `${p.is_public ? "public" : "private"}, max-age=31536000, immutable` },
  });
});
