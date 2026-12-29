import { requireRole } from "@/lib/auth";
import { tx } from "@/lib/db";
import { ApiError, body, route, str } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import { salary } from "@/lib/washers";
export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireRole("ADMIN");
  const { id } = await ctx.params;
  const b = await body(req);
  await tx(async (run) => {
    const [u] = await run("SELECT id FROM users WHERE id=$1 AND role='WASHER' FOR UPDATE", [id]);
    if (!u) throw new ApiError(404, "Мойщик не найден");
    if ("full_name" in b) await run("UPDATE users SET full_name=$2 WHERE id=$1", [id, str(b.full_name, "Имя", 80)]);
    if ("salary_type" in b) {
      const p = salary(b);
      await run("UPDATE washer_profiles SET salary_type=$2, salary_value=$3 WHERE user_id=$1", [id, p.type, p.value]);
    }
    if (typeof b.is_active === "boolean") {
      if (!b.is_active && (await run("SELECT 1 FROM orders WHERE washer_id=$1 AND status='IN_PROGRESS'", [id])).length) throw new ApiError(409, "Мойщик сейчас моет машину. Отключите его после завершения");
      await run("UPDATE users SET is_active=$2 WHERE id=$1", [id, b.is_active]);
      if (!b.is_active) await run("UPDATE orders SET washer_id=NULL WHERE washer_id=$1 AND status='NEW'", [id]);
    }
    if (b.password) {
      const p = str(b.password, "Пароль", 200);
      if (p.length < 8) throw new ApiError(400, "Пароль должен быть не короче 8 символов");
      await run("UPDATE users SET password_hash=$2 WHERE id=$1", [id, await hashPassword(p)]);
    }
  });
});
