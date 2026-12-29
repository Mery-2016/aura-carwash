import { startSession } from "@/lib/auth";
import { q } from "@/lib/db";
import { ApiError, body, limit, route, str } from "@/lib/http";
import { hashPassword, verifyPassword } from "@/lib/password";

let dummy: Promise<string> | undefined;
export const POST = route(async (req) => {
  limit(req, "login", 10, 5 * 60_000);
  const b = await body(req);
  const [u] = await q("SELECT id, role, full_name, password_hash, is_active FROM users WHERE login=$1", [str(b.login, "Логин", 80).toLowerCase()]);
  // без аккаунта тоже считаем хэш, чтобы по времени ответа нельзя было угадать логин
  const ok = await verifyPassword(str(b.password, "Пароль", 200), u?.password_hash ?? (await (dummy ??= hashPassword("-"))));
  if (!u || !ok || !u.is_active) throw new ApiError(401, "Неверный логин или пароль");
  await startSession(u.id, req);
  return { role: u.role, full_name: u.full_name };
});
