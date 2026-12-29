import { timingSafeEqual } from "node:crypto";
import { acceptUpdate } from "@/lib/bot";
import { ApiError, body, route } from "@/lib/http";
import { webhookSecret } from "@/lib/telegram";

export const POST = route(async (req) => {
  const got = Buffer.from(req.headers.get("x-telegram-bot-api-secret-token") ?? "");
  const want = Buffer.from(webhookSecret());
  if (!process.env.TELEGRAM_BOT_TOKEN || got.length !== want.length || !timingSafeEqual(got, want)) throw new ApiError(403, "Доступ закрыт");
  acceptUpdate(await body(req));
});
