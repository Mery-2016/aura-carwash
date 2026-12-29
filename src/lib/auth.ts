import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { q } from "./db";
import { ApiError } from "./http";

export type User = { id: string; role: "ADMIN" | "WASHER"; full_name: string };
const COOKIE = "aura_session";
const DAYS = 14;

async function secret() {
  const [r] = await q("SELECT value FROM settings WHERE key = 'session_secret'");
  return new TextEncoder().encode(r.value);
}

export async function startSession(userId: string, req: Request) {
  const token = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(userId).setIssuedAt().setExpirationTime(`${DAYS}d`).sign(await secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // по http сайт открывают только в локальной сети с телефона
    secure: req.headers.get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: DAYS * 86400,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** Роль и активность читаются из базы на каждый запрос: уволенный мойщик теряет доступ сразу. */
export async function getUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, await secret(), { algorithms: ["HS256"] });
    const [u] = await q<User>("SELECT id, role, full_name FROM users WHERE id = $1 AND is_active", [payload.sub]);
    return u ?? null;
  } catch {
    return null;
  }
}

export async function requireRole(role: User["role"]): Promise<User> {
  const u = await getUser();
  if (!u) throw new ApiError(401, "Войдите в систему");
  if (u.role !== role) throw new ApiError(403, "Нет доступа");
  return u;
}
