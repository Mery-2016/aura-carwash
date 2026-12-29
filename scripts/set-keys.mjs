// Спрашивает ключи, не показывая их на экране, проверяет и сохраняет в .env
// Запуск: npm run keys
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";

const FILE = process.env.ENV_FILE || ".env";
if (!existsSync(FILE)) copyFileSync(".env.example", FILE);
const read = (k) => readFileSync(FILE, "utf8").match(new RegExp(`^${k}=(.*)$`, "m"))?.[1].trim() ?? "";
function save(k, v) {
  const s = readFileSync(FILE, "utf8"), re = new RegExp(`^${k}=.*$`, "m");
  writeFileSync(FILE, re.test(s) ? s.replace(re, () => `${k}=${v}`) : `${s.trimEnd()}\n${k}=${v}\n`);
}

const rl = createInterface({ input: process.stdin, output: new Writable({ write: (_c, _e, cb) => cb() }), terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();
rl.on("SIGINT", () => process.exit(1));

const TOKEN = /^\d+:[\w-]{30,}$/;
let gotToken = false;

async function ask(key, title, valid, hint) {
  for (;;) {
    process.stdout.write(`\n${title}\nВставьте и нажмите Enter (на экране ничего не появится). Пустой Enter — пропустить: `);
    const { value, done } = await lines.next();
    const v = (value ?? "").trim().replace(/^["']|["']$/g, "");
    process.stdout.write("\n");
    if (!v) return console.log(read(key) ? "Оставлено прежнее значение." : done ? "Пропущено." : "Пропущено, значение пустое.");
    // токен бота узнаём сами, даже если его вставили в вопрос про ключ ИИ
    if (key !== "TELEGRAM_BOT_TOKEN" && TOKEN.test(v)) { save("TELEGRAM_BOT_TOKEN", v); gotToken = true; return console.log("Это токен Telegram-бота. Сохранён, ключ ИИ прежний."); }
    if (valid.test(v)) { save(key, v); return console.log(`Сохранено, символов: ${v.length}.`); }
    console.log(`Не похоже на нужный ключ. ${hint}`);
    if (done) return;
  }
}

const before = read("AI_API_KEY");
await ask("AI_API_KEY", "Ключ ИИ: OpenAI или Gemini", /^(sk-|AIza|AQ\.)\S{15,}$/, "Ключ OpenAI начинается с sk-, ключ Gemini с AIza или AQ.");
const key = read("AI_API_KEY");
if (key && key !== before) {
  const openai = key.startsWith("sk-");
  save("AI_BASE_URL", openai ? "https://api.openai.com/v1" : "https://generativelanguage.googleapis.com/v1beta/openai");
  save("AI_MODEL", openai ? "gpt-6-luna" : "gemini-3.5-flash-lite");
  save("AI_REASONING_EFFORT", openai ? "none" : "");
  console.log(`Это ключ ${openai ? "OpenAI" : "Gemini"}, модель выбрана.`);
}
if (!gotToken) await ask("TELEGRAM_BOT_TOKEN", "Токен Telegram-бота", TOKEN, "Он выглядит как 123456789:AAH...");
if (read("TELEGRAM_BOT_TOKEN")) {
  const me = await fetch(`https://api.telegram.org/bot${read("TELEGRAM_BOT_TOKEN")}/getMe`, { signal: AbortSignal.timeout(15_000) }).then((r) => r.json()).catch(() => null);
  console.log(me?.ok ? `Это бот @${me.result.username}. Если он от другого проекта, запустите команду ещё раз.` : me ? "Telegram не принял токен. Скопируйте его заново." : "Проверить бота не удалось: нет связи с Telegram.");
}
rl.close();
console.log(`\nГотово. Ключ ИИ: ${read("AI_API_KEY") ? "есть" : "нет"}. Токен бота: ${read("TELEGRAM_BOT_TOKEN") ? "есть" : "нет"}.`);
