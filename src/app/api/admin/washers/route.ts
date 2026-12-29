import { requireRole } from "@/lib/auth";
import { q, tx } from "@/lib/db";
import { ApiError, body, route, str } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import { at, localDate } from "@/lib/time";
import { salary } from "@/lib/washers";
export const GET = route(async (req) => {
  await requireRole("ADMIN");
  const month = new URL(req.url).searchParams.get("month") ?? localDate().slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new ApiError(400, "Неверный месяц");
  const [y, m] = month.split("-").map(Number);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  return q(
    `SELECT u.id, u.login, u.full_name, u.is_active, p.salary_type, p.salary_value, count(o.id)::int AS cars, COALESCE(sum(o.washer_earnings),0)::int AS earned
     FROM users u JOIN washer_profiles p ON p.user_id=u.id
     LEFT JOIN orders o ON o.washer_id=u.id AND o.status='COMPLETED' AND o.completed_at >= $1 AND o.completed_at < $2
     WHERE u.role='WASHER' GROUP BY u.id, p.user_id ORDER BY u.is_active DESC, u.full_name`,
    [at(`${month}-01`), at(next)],
  );
});
export const POST = route(async (req) => {
  await requireRole("ADMIN");
  const b = await body(req);
  const name = str(b.full_name, "Имя", 80), login = str(b.login, "Логин", 80).toLowerCase(), password = str(b.password, "Пароль", 200);
  if (password.length < 8) throw new ApiError(400, "Пароль должен быть не короче 8 символов");
  const pay = salary(b);
  const hash = await hashPassword(password);
  if ((await q("SELECT 1 FROM users WHERE login=$1", [login])).length) throw new ApiError(409, "Такой логин уже занят");
  return tx(async (run) => {
    const [u] = await run("INSERT INTO users (login,password_hash,role,full_name) VALUES ($1,$2,'WASHER',$3) RETURNING id", [login, hash, name]);
    await run("INSERT INTO washer_profiles VALUES ($1,$2,$3)", [u.id, pay.type, pay.value]);
    return u;
  });
});
