import { EventEmitter } from "node:events";

/** content — цены и тексты сайта, orders — заказы и боксы, questions — вопросы владельцу, completed — машина уехала */
export type BusEvent =
  | { type: "content" | "orders" | "questions" }
  | { type: "completed"; box: number; washer: string; earnings: number; at: string };

const g = globalThis as unknown as { __auraBus?: EventEmitter };
export const bus = (g.__auraBus ??= new EventEmitter().setMaxListeners(0));
export const emit = (e: BusEvent) => bus.emit("event", e);
