import { createHmac } from "node:crypto";

const token = () => process.env.TELEGRAM_BOT_TOKEN;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Секрет для webhook выводится из токена, поэтому отдельная переменная не нужна */
export const webhookSecret = () => createHmac("sha256", token() ?? "").update("aura-webhook").digest("hex");

/**
 * Обрывы связи, 429 и 5xx повторяются: без этого готовый ответ клиенту терялся бы при первом же сбое сети.
 * Если обрыв случился после отправки, сообщение может прийти дважды. Это лучше, чем не прийти совсем.
 */
export async function tg(method: string, payload: object, { timeoutMs = 15_000, tries = 4 } = {}): Promise<any> {
  for (let n = 1; ; n++) {
    let error: Error;
    let final = n >= tries;
    let wait = 500 * 2 ** (n - 1);
    try {
      const res = await fetch(`${process.env.TELEGRAM_API_URL || "https://api.telegram.org"}/bot${token()}/${method}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const data = await res.json();
      if (data.ok) return data.result;
      error = new Error(`Telegram ${method}: ${data.description}`);
      if (res.status !== 429 && res.status < 500) final = true; // ошибка в самом запросе, повтор не поможет
      if (data.parameters?.retry_after) wait = Math.min(data.parameters.retry_after, 10) * 1000;
    } catch (e: any) {
      // «fetch failed» ничего не объясняет, настоящая причина лежит в cause
      const c = e.cause;
      error = new Error(`${method}: ${e.message} ${[c?.code, c?.message, ...(c?.errors ?? []).map((x: any) => `${x.code} ${x.address}`)].filter(Boolean).join(", ")}`);
    }
    if (final) throw error;
    console.warn(`Telegram, попытка ${n} из ${tries}: ${error.message}`);
    await pause(wait);
  }
}

export async function sendTelegram(chatId: string, text: string) {
  if (!token()) throw new Error("TELEGRAM_BOT_TOKEN не задан");
  await tg("sendMessage", { chat_id: chatId, text });
}

/** Сбой уведомления не должен ломать запись клиента */
export async function notifyOwner(text: string) {
  const chat = process.env.TELEGRAM_OWNER_CHAT_ID;
  if (!token() || !chat) return;
  await sendTelegram(chat, text).catch((e) => console.error("Уведомление владельцу не отправлено:", e.message));
}
