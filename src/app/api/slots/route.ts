import { int, route } from "@/lib/http";
import { freeSlots } from "@/lib/orders";
export const GET = route(async (req) => {
  const p = new URL(req.url).searchParams;
  return freeSlots(p.get("date") ?? "", int(p.get("duration"), "Длительность", 5, 10_000));
});
