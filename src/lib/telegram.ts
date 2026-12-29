const token = () => process.env.TELEGRAM_BOT_TOKEN;

export async function tg(method: string, payload: object, timeoutMs = 15_000): Promise<any> {
  const res = await fetch(`${process.env.TELEGRAM_API_URL || "https://api.telegram.org"}/bot${token()}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  }).catch((e) => {
    // «fetch failed» ничего не объясняет, настоящая причина лежит в cause
    const c = e.cause;
    throw new Error(`${method}: ${e.message} ${[c?.code, c?.message, ...(c?.errors ?? []).map((x: any) => `${x.code} ${x.address}`)].filter(Boolean).join(", ")}`);
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`Telegram ${method}: ${data.description}`);
  return data.result;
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
