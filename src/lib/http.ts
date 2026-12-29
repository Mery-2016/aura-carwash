export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Единая обработка ошибок: понятный текст клиенту, подробности только в лог. */
export function route<C>(fn: (req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C) => {
    try {
      const r = await fn(req, ctx);
      return r instanceof Response ? r : Response.json(r ?? { ok: true });
    } catch (e: any) {
      if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
      if (e?.code === "23505" && e.constraint === "one_order_per_box") return Response.json({ error: "Этот бокс уже заняли. Выберите другой" }, { status: 409 });
      if (e?.code === "23505" && e.constraint === "one_order_per_washer") return Response.json({ error: "Сначала завершите текущую машину" }, { status: 409 });
      if (e?.code === "23505") return Response.json({ error: "Такая запись уже есть" }, { status: 409 });
      console.error(e);
      return Response.json({ error: "Сервер не смог выполнить запрос. Попробуйте ещё раз" }, { status: 500 });
    }
  };
}

export async function body(req: Request): Promise<Record<string, any>> {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new ApiError(400, "Неверный формат запроса");
  return b;
}

export function str(v: unknown, label: string, max = 200, required = true): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) throw new ApiError(400, `Заполните поле «${label}»`);
  if (s.length > max) throw new ApiError(400, `Поле «${label}» длиннее ${max} символов`);
  return s;
}

export function int(v: unknown, label: string, min: number, max: number): number {
  const n = typeof v === "string" && v.trim() ? Number(v) : v;
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) throw new ApiError(400, `«${label}»: целое число от ${min} до ${max}`);
  return n;
}

const g = globalThis as unknown as { __auraHits?: Map<string, number[]> };
const hits: Map<string, number[]> = (g.__auraHits ??= new Map());

/** Простое ограничение частоты в памяти процесса */
export function limit(req: Request, name: string, max: number, windowMs: number) {
  const ip = req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
  const key = `${name}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw new ApiError(429, "Слишком много попыток. Подождите немного");
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(key, recent);
}
