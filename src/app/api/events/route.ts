import { getUser } from "@/lib/auth";
import { bus, type BusEvent } from "@/lib/bus";
import { route } from "@/lib/http";
export const dynamic = "force-dynamic";

/** Поток событий: гость узнаёт только об изменениях сайта, мойщик ещё о заказах, владелец обо всём. */
export const GET = route(async (req) => {
  const role = (await getUser())?.role;
  const allowed = role === "ADMIN" ? ["content", "orders", "questions", "completed"] : role === "WASHER" ? ["content", "orders"] : ["content"];
  const enc = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream({
    start(c) {
      const send = (s: string) => {
        try { c.enqueue(enc.encode(s)); } catch { stop(); }
      };
      const on = (e: BusEvent) => allowed.includes(e.type) && send(`data: ${JSON.stringify(e)}\n\n`);
      const ping = setInterval(() => send(": ping\n\n"), 25_000);
      stop = () => { clearInterval(ping); bus.off("event", on); };
      bus.on("event", on);
      req.signal.addEventListener("abort", () => { stop(); try { c.close(); } catch {} });
      send(": ok\n\n");
    },
    cancel: () => stop(),
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", "x-accel-buffering": "no" } });
});
