import { chat } from "./ai";
import { tg } from "./telegram";

const g = globalThis as unknown as { __auraBot?: boolean };
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function handle(m: any) {
  const chatId = String(m.chat.id);
  const send = (text: string) => tg("sendMessage", { chat_id: chatId, text });
  if (m.chat.type !== "private") return;
  if (!m.text) return send("Напишите, пожалуйста, текстом: какую услугу и когда вы хотите.");
  if (m.text === "/id") return send(`ID этого чата: ${chatId}`);
  if (m.text.startsWith("/start"))
    return send("Здравствуйте. Это AURA Detail & Wash, мойка на Чиланзаре, работаем каждый день с 8:00 до 21:00.\n\nПодскажу цены и запишу на удобное время. Например: «хочу помыть машину завтра вечером».");
  await tg("sendChatAction", { chat_id: chatId, action: "typing" }).catch(() => {});
  const contact = m.from?.username ? `@${m.from.username}` : [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ") || chatId;
  await send(await chat({ id: `tg:${chatId}`, channel: "TELEGRAM", contact }, m.text.slice(0, 1500)));
}

/** Long polling: не нужен публичный адрес, поэтому бот работает и на локальной машине */
export async function startBot() {
  if (!process.env.TELEGRAM_BOT_TOKEN || g.__auraBot) return;
  g.__auraBot = true;
  let offset = 0;
  await tg("deleteWebhook", {}).catch((e) => console.error(e.message));
  console.log("Telegram-бот запущен");
  for (;;) {
    try {
      const updates: any[] = await tg("getUpdates", { offset, timeout: 30, allowed_updates: ["message"] }, 45_000);
      // разные клиенты обрабатываются параллельно, сообщения одного — по порядку
      const chats = new Map<number, any[]>();
      for (const u of updates) {
        offset = u.update_id + 1;
        if (u.message) chats.set(u.message.chat.id, [...(chats.get(u.message.chat.id) ?? []), u.message]);
      }
      await Promise.all(
        [...chats.values()].map(async (list) => {
          for (const m of list) await handle(m).catch((e) => console.error("Telegram-бот:", e.message));
        }),
      );
    } catch (e: any) {
      console.error("Telegram-бот:", e.message);
      await pause(5000);
    }
  }
}
