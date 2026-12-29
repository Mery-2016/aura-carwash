import { requireRole } from "@/lib/auth";
import { emit } from "@/lib/bus";
import { tx } from "@/lib/db";
import { ApiError, body, route, str } from "@/lib/http";
const KEYS = ["hero_title", "hero_subtitle", "hero_image", "address", "landmark", "phone", "yandex_url", "gis_url", "telegram_url"];
export const PUT = route(async (req) => {
  await requireRole("ADMIN");
  const b = await body(req);
  await tx(async (run) => {
    for (const k of KEYS.filter((k) => k in b)) {
      const v = str(b[k], k, 500, false);
      if (k.endsWith("_url") && v && !/^https:\/\//.test(v)) throw new ApiError(400, "Ссылка должна начинаться с https://");
      if (k === "hero_title" && !v) throw new ApiError(400, "Заголовок не может быть пустым");
      await run("INSERT INTO site_content (key,value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=$2, updated_at=now()", [k, v]);
    }
  });
  emit({ type: "content" });
});
