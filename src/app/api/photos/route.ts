import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { ApiError, route } from "@/lib/http";

const MAX = 8 * 1024 * 1024;
function mime(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  throw new ApiError(400, "Подойдёт фото в формате JPEG, PNG или WebP");
}
export const POST = route(async (req) => {
  const u = await getUser();
  if (!u) throw new ApiError(401, "Войдите в систему");
  if (Number(req.headers.get("content-length") ?? 0) > MAX) throw new ApiError(413, "Фото больше 8 МБ");
  const data = Buffer.from(await req.arrayBuffer());
  if (data.length > MAX) throw new ApiError(413, "Фото больше 8 МБ");
  // фото машин с номерами видят только сотрудники; фото от владельца идут на сайт
  const [p] = await q("INSERT INTO photos (mime, data, is_public, uploaded_by) VALUES ($1,$2,$3,$4) RETURNING id", [mime(data), data, u.role === "ADMIN", u.id]);
  return { url: `/api/photos/${p.id}` };
});
