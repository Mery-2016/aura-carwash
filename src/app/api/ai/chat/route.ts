import { chat } from "@/lib/ai";
import { q } from "@/lib/db";
import { ApiError, body, limit, route, str } from "@/lib/http";

function session(v: unknown) {
  if (typeof v !== "string" || !/^[0-9a-f-]{36}$/.test(v)) throw new ApiError(400, "Неверная сессия чата");
  return `web:${v}`;
}
export const GET = route(async (req) => q("SELECT id, role, content FROM chat_messages WHERE session_id=$1 ORDER BY id DESC LIMIT 50", [session(new URL(req.url).searchParams.get("session"))]).then((r) => r.reverse()));
export const POST = route(async (req) => {
  limit(req, "chat", 20, 5 * 60_000);
  const b = await body(req);
  const id = session(b.session);
  return { reply: await chat({ id, channel: "WEB_CHAT", contact: "Чат на сайте" }, str(b.message, "Сообщение", 1000)) };
});
