import { chat } from "./ai";
import { tg, webhookSecret } from "./telegram";

const g = globalThis as unknown as { __auraBot?: boolean; __auraSeen?: Set<number>; __auraQueue?: Map<number, Promise<void>> };
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function handle(m: any) {
  const chatId = String(m.chat.id);
  const send = (text: string) => tg("sendMessage", { chat_id: chatId, text });
  if (m.chat.type !== "private") return;
  if (!m.text) return send("Напишите, пожалуйста, текстом: какую услугу и когда вы хотите.");
  if (m.text === "/id") return send(`ID этого чата: ${chatId}`);
  if (m.text.startsWith("/start"))
    return send("Здравствуйте. Это AURA Detail & Wash, мойка на Чиланзаре, работаем каждый день с 8:00 до 21:00.\n\nПодскажу цены и запишу на удобное время. Например: «хочу помыть машину завтра вечером».");
  await tg("sendChatAction", { chat_id: chatId, action: "typing" }, { tries: 1 }).catch(() => {});
  const contact = m.from?.username ? `@${m.from.username}` : [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ") || chatId;
  await send(await chat({ id: `tg:${chatId}`, channel: "TELEGRAM", contact }, m.text.slice(0, 1500)));
}

/** Ошибка одного сообщения не останавливает бота. В журнал идёт только время, без текста и имён */
async function answer(m: any) {
  const t = Date.now();
  await handle(m).then(
    () => console.log(`Telegram-бот: сообщение обработано за ${Date.now() - t} мс`),
    (e) => console.error("Telegram-бот: ответ не доставлен:", e.message),
  );
}

/**
 * Сообщение из webhook. Telegram ждёт быстрый ответ 200, поэтому обработка идёт после него:
 * разные клиенты параллельно, сообщения одного по порядку. Повторно присланное обновление пропускаем.
 */
export function acceptUpdate(u: any) {
  const seen = (g.__auraSeen ??= new Set());
  const queue = (g.__auraQueue ??= new Map());
  if (!u?.message?.chat || seen.has(u.update_id)) return;
  seen.add(u.update_id);
  if (seen.size > 1000) seen.delete(seen.values().next().value!);
  const id = u.message.chat.id;
  const job = (queue.get(id) ?? Promise.resolve()).then(() => answer(u.message));
  queue.set(id, job);
  void job.then(() => queue.get(id) === job && queue.delete(id));
}

/** На Railway есть публичный адрес, и Telegram сам присылает сообщения. На своём компьютере бот их опрашивает */
export async function startBot() {
  if (!process.env.TELEGRAM_BOT_TOKEN || g.__auraBot) return;
  g.__auraBot = true;
  const domain = process.env.RAILWAY_PUBLIC_DOMAIN;
  return domain ? listen(`https://${domain}/api/telegram/webhook`) : poll();
}

async function listen(url: string) {
  for (;;) {
    try {
      await tg("setWebhook", { url, secret_token: webhookSecret(), allowed_updates: ["message"] });
      return console.log("Telegram-бот запущен: webhook");
    } catch (e: any) {
      console.error("Telegram-бот: webhook не установлен:", e.message);
      await pause(15_000);
    }
  }
}

async function poll() {
  let offset = 0;
  await tg("deleteWebhook", {}).catch((e) => console.error(e.message));
  console.log("Telegram-бот запущен: опрос");
  for (;;) {
    try {
      const updates: any[] = await tg("getUpdates", { offset, timeout: 30, allowed_updates: ["message"] }, { timeoutMs: 45_000, tries: 1 });
      // разные клиенты обрабатываются параллельно, сообщения одного — по порядку
      const chats = new Map<number, any[]>();
      for (const u of updates) {
        offset = u.update_id + 1;
        if (u.message) chats.set(u.message.chat.id, [...(chats.get(u.message.chat.id) ?? []), u.message]);
      }
      await Promise.all([...chats.values()].map(async (list) => { for (const m of list) await answer(m); }));
    } catch (e: any) {
      console.error("Telegram-бот:", e.message);
      await pause(5000);
    }
  }
}
