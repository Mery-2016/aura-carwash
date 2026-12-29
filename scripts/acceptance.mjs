// Приёмка по критериям ТЗ. Запуск: npm run build && npm test
// Поднимает сайт на временной базе; ИИ-модель и Telegram заменены имитацией.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";

const PORT = 3111, MOCK = 3112, BASE = `http://localhost:${PORT}`;
const dir = mkdtempSync(path.join(tmpdir(), "aura-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0, passed = 0;
const ok = (cond, name, info = "") => { cond ? passed++ : failed++; console.log(`${cond ? "  ok  " : "ОШИБКА"} ${name}${cond ? "" : ` ${JSON.stringify(info)}`}`); };

const tomorrow = new Date(Date.now() + 29 * 3600_000).toISOString().slice(0, 10);
const inbox = [], sent = [], toolResults = [];
let aiDown = false, busyOnce = true, dropSends = 0, hook = null;
const call = (name, args) => ({ role: "assistant", content: null, tool_calls: [{ id: `c${Math.random()}`, type: "function", function: { name, arguments: JSON.stringify(args) } }] });
function model(messages) {
  const last = messages.at(-1);
  const user = messages.filter((m) => m.role === "user").at(-1).content;
  if (last.role === "tool") {
    toolResults.push(JSON.parse(last.content));
    const r = JSON.parse(last.content);
    if (r.free) return { role: "assistant", content: `Свободно: ${r.free.filter((t) => t >= "17:00").slice(0, 3).join(", ")}. Как вас зовут и какой телефон?` };
    if (r.when) return { role: "assistant", content: `Записал вас ${r.when}.` };
    return { role: "assistant", content: "Я передал ваш вопрос администратору, он скоро с вами свяжется." };
  }
  if (user.includes("завтра вечером")) return call("check_available_slots", { date: tomorrow, duration_minutes: 30 });
  if (user.includes("Тимур")) return call("create_booking", { customer_name: "Тимур", customer_phone: "901112233", service_ids: ["body_wash"], date: tomorrow, time: "18:00" });
  return call("escalate_to_human", { question_text: user });
}
const mock = createServer(async (req, res) => {
  let raw = ""; for await (const c of req) raw += c;
  const b = raw ? JSON.parse(raw) : {};
  const json = (o, s = 200) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  if (req.url.endsWith("/chat/completions") && busyOnce) { busyOnce = false; return json({ error: "limit" }, 429); }
  if (req.url.endsWith("/chat/completions")) return aiDown ? json({ error: "down" }, 500) : json({ choices: [{ message: model(b.messages) }] });
  if (req.url.endsWith("/getUpdates")) { for (let i = 0; i < 20 && !inbox.length; i++) await sleep(100); return json({ ok: true, result: inbox.splice(0) }); }
  if (req.url.endsWith("/setWebhook")) hook = b;
  if (req.url.endsWith("/sendMessage")) { if (dropSends > 0) { dropSends--; return req.socket.destroy(); } sent.push(b); }
  json({ ok: true, result: true });
}).listen(MOCK);

const env = { ...process.env, RAILWAY_PUBLIC_DOMAIN: "", DATABASE_URL: "", DATA_DIR: dir, ADMIN_LOGIN: "admin", ADMIN_PASSWORD: "test-admin-1", WASHER_LOGIN: "aziz", WASHER_PASSWORD: "test-washer-1", AI_API_KEY: "mock", AI_BASE_URL: `http://localhost:${MOCK}/v1`, TELEGRAM_BOT_TOKEN: "mock", TELEGRAM_API_URL: `http://localhost:${MOCK}`, TELEGRAM_OWNER_CHAT_ID: "1" };
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
  env,
  stdio: ["ignore", "ignore", "pipe"],
});
let log = ""; server.stderr.on("data", (d) => (log += d));

const client = (ip) => {
  let cookie = "";
  return async (url, method = "GET", data) => {
    const bin = data instanceof Uint8Array;
    const r = await fetch(BASE + url, { method, redirect: "manual", headers: { cookie, "x-forwarded-for": ip, ...(data && !bin ? { "content-type": "application/json" } : {}) }, body: data ? (bin ? data : JSON.stringify(data)) : undefined });
    const c = r.headers.get("set-cookie"); if (c) cookie = c.split(";")[0];
    const text = await r.text(); let body = text; try { body = JSON.parse(text); } catch {}
    return { s: r.status, b: body, loc: r.headers.get("location"), cookie: () => cookie };
  };
};
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);

try {
  for (let i = 0; ; i++) { try { if ((await fetch(BASE + "/api/services")).ok) break; } catch {} if (i > 80) throw new Error("Сервер не запустился"); await sleep(500); }
  const guest = client("1.1.1.1"), admin = client("1.1.1.2"), aziz = client("1.1.1.3"), bek = client("1.1.1.4");

  console.log("\nДоступ");
  ok((await guest("/api/admin/orders")).s === 401, "гость не читает заказы");
  ok((await guest("/admin")).loc?.endsWith("/login"), "гостя с /admin отправляет на вход");
  ok((await guest("/api/auth/login", "POST", { login: "admin", password: "wrong" })).s === 401, "неверный пароль не пускает");
  ok((await admin("/api/auth/login", "POST", { login: "admin", password: "test-admin-1" })).b.role === "ADMIN", "владелец входит");
  ok((await aziz("/api/auth/login", "POST", { login: "aziz", password: "test-washer-1" })).b.role === "WASHER", "мойщик входит");
  ok((await aziz("/api/admin/orders")).s === 403, "мойщик не читает заказы владельца");
  ok((await aziz("/api/admin/services/body_wash", "PUT", { price: 1 })).s === 403, "мойщик не меняет цены");
  ok((await aziz("/admin")).loc?.endsWith("/washer"), "мойщика с /admin отправляет на его экран");

  console.log("\nЦены");
  ok((await guest("/api/services")).b.length === 5, "на сайте 5 услуг");
  await admin("/api/admin/services/body_wash", "PUT", { price: 65000 });
  ok((await guest("/")).b.replace(/\u00a0/g, " ").includes("65 000 сум"), "новая цена сразу на странице сайта");
  await admin("/api/admin/services/body_wash", "PUT", { price: 60000 });

  console.log("\nОнлайн-запись");
  const book = (t, ids = ["body_wash", "engine_wash"]) => guest("/api/orders", "POST", { customer_name: "Анна", customer_phone: "+998 90 123-45-67", service_ids: ids, scheduled_at: `${tomorrow}T${t}:00+05:00` });
  const slots = (d = 75) => guest(`/api/slots?date=${tomorrow}&duration=${d}`).then((r) => r.b.map((x) => new Date(Date.parse(x) + 5 * 3600_000).toISOString().slice(11, 16)));
  const s0 = await slots();
  ok(s0[0] === "08:00" && s0.at(-1) === "19:30", "слоты с 8:00, последний успевает до 21:00", s0);
  const race = await Promise.all(Array.from({ length: 5 }, () => book("10:00")));
  ok(race.filter((r) => r.s === 200).length === 3 && race.filter((r) => r.s === 409).length === 2, "из 5 одновременных записей проходят 3, по числу боксов", race.map((r) => r.s));
  ok(race.find((r) => r.s === 200).b.total_price === 150000, "две услуги дают 150 000 сум");
  const s1 = await slots();
  ok(!s1.includes("10:00") && !s1.includes("11:00") && s1.includes("11:30") && s1.includes("08:30"), "занятое время пропало из сетки", s1);
  ok((await book("10:07")).s === 409 && (await book("20:30")).s === 409, "время мимо сетки и после закрытия не принимается");
  ok((await guest("/api/orders", "POST", { customer_name: "А", customer_phone: "123", service_ids: ["complex"], scheduled_at: `${tomorrow}T12:00:00+05:00` })).s === 400, "неверный телефон не принимается");

  console.log("\nМойщики");
  const nw = await admin("/api/admin/washers", "POST", { full_name: "Бек", login: "bek", password: "test-bek-1", salary_type: "FIXED", salary_value: 40000 });
  ok(nw.s === 200 && (await bek("/api/auth/login", "POST", { login: "bek", password: "test-bek-1" })).s === 200, "новый мойщик добавлен и входит");

  console.log("\nРабота в боксе");
  const events = []; const ac = new AbortController();
  const cookie = (await admin("/api/auth/me")).cookie();
  void fetch(BASE + "/api/events", { headers: { cookie }, signal: ac.signal }).then(async (r) => { for await (const c of r.body) events.push(Buffer.from(c).toString()); }).catch(() => {});
  await sleep(300);
  const photo = (await aziz("/api/photos", "POST", JPG)).b.url;
  ok((await guest(photo)).s === 404 && (await bek(photo)).s === 404 && (await admin(photo)).s === 200, "фото машины видят только владелец и её мойщик");
  ok((await aziz("/api/photos", "POST", new TextEncoder().encode("<svg onload=alert(1)>"))).s === 400, "не-фото не загружается");
  const walk = (c, box, ids, p) => c("/api/washer/orders/walk-in", "POST", { box_id: box, service_ids: ids, client_location: "LEFT_KEYS", car_photo_url: p });
  const w1 = await walk(aziz, 2, ["complex"], photo);
  ok(w1.s === 200, "заказ без записи взят в работу", w1.b);
  await sleep(200);
  ok(events.join("").includes('"orders"'), "событие пришло в админку без перезагрузки");
  const st = (await admin("/api/admin/boxes/realtime")).b.boxes[1].order;
  ok(st?.washer_name === "Азиз Каримов" && st.total_price === 120000 && st.started_at && st.car_photo_url === photo && st.client_location === "LEFT_KEYS", "в боксе 2 видны имя, фото, сумма, начало и где клиент", st);
  const bp = (await bek("/api/photos", "POST", JPG)).b.url;
  ok((await walk(bek, 2, ["complex"], bp)).s === 409, "занятый бокс второй раз не занять");
  ok((await walk(aziz, 3, ["complex"], photo)).s === 409, "мойщик не ведёт две машины сразу");
  const upd = await aziz(`/api/washer/orders/${w1.b.id}`, "PATCH", { service_ids: ["complex", "engine_wash"] });
  ok(upd.b.total_price === 210000, "правка процедур пересчитала сумму", upd.b);
  ok((await bek(`/api/washer/orders/${w1.b.id}/complete`, "POST")).s === 404, "чужой заказ закрыть нельзя");
  const c1 = await aziz(`/api/washer/orders/${w1.b.id}/complete`, "POST");
  ok(c1.b.earnings === 63000 && c1.b.today.sum === 63000, "30% от 210 000 = 63 000 за машину и за день", c1.b);
  await sleep(200);
  ok(events.join("").includes('"completed"') && events.join("").includes("63000"), "админке пришло «уехала» с заработком");
  ok((await admin("/api/admin/boxes/realtime")).b.boxes.every((b) => !b.order), "бокс освободился");
  const w2 = await walk(bek, 1, ["body_wash"], bp);
  ok((await bek(`/api/washer/orders/${w2.b.id}/complete`, "POST")).b.earnings === 40000, "фиксированная ставка 40 000");
  await admin(`/api/admin/washers/${nw.b.id}`, "PATCH", { salary_type: "PERCENT", salary_value: 50 });
  const wl = (await admin("/api/admin/washers")).b;
  ok(wl.find((w) => w.id === nw.b.id).earned === 40000 && wl.find((w) => w.login === "aziz").earned === 63000, "заработок за месяц верный, смена ставки прошлое не меняет", wl);
  const day = (await admin("/api/admin/orders?period=day")).b.orders;
  ok(day.length === 2 && day.every((o) => o.washer_name), "заказы за сегодня с именами мойщиков", day.length);
  ok((await bek("/api/washer/orders/today")).b.orders.every((o) => o.washer_id !== w1.b.washer_id), "мойщик не видит чужих заказов");

  console.log("\nИИ-администратор");
  const say = async (text) => { const n = sent.length; inbox.push({ update_id: Date.now(), message: { text, chat: { id: 77, type: "private" }, from: { username: "timur" } } }); for (let i = 0; i < 60; i++) { const m = sent.slice(n).find((x) => x.chat_id === "77"); if (m) return m.text; await sleep(100); } return ""; };
  const r1 = await say("хочу помыть машину завтра вечером");
  ok(r1.includes("17:00"), "Telegram: предлагает реальное свободное время, даже если ИИ сначала ответил «лимит»", r1);
  const r2 = await say("Тимур, 901112233, в 18:00");
  ok(r2.startsWith("Записал"), "Telegram: записывает клиента", r2);
  const all = (await admin(`/api/admin/orders?period=custom&from=${tomorrow}&to=${tomorrow}`)).b.orders;
  ok(all.some((o) => o.source === "TELEGRAM" && o.customer_name === "Тимур" && o.status === "NEW"), "запись из Telegram появилась в админке");
  await sleep(200);
  ok(sent.some((m) => m.chat_id === "1" && m.text.includes("Тимур")), "владельцу пришло уведомление");
  const session = "11111111-1111-1111-1111-111111111111";
  await guest("/api/ai/chat", "POST", { session, message: "Есть скидка для такси?" });
  aiDown = true;
  const down = await guest("/api/ai/chat", "POST", { session, message: "Алло" });
  ok(down.b.reply?.includes("передал ваш вопрос"), "при сбое ИИ вопрос уходит владельцу", down.b);
  const esc = (await admin("/api/admin/escalations")).b;
  ok(esc.length === 2 && esc.some((e) => e.question_text.includes("такси")), "вопросы видны в админке", esc);
  await admin(`/api/admin/escalations/${esc.find((e) => e.question_text.includes("такси")).id}`, "POST", { answer: "Да, 10% по будням" });
  ok((await guest(`/api/ai/chat?session=${session}`)).b.some((m) => m.role === "owner"), "ответ владельца пришёл в чат на сайте");
  ok((await guest("/api/ai/chat?session=tg:77")).s === 400, "чужую переписку из Telegram не прочитать");

  console.log("\nTelegram через webhook");
  {
    const port = PORT + 2, hookDir = mkdtempSync(path.join(tmpdir(), "aura-hook-"));
    const second = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { env: { ...env, DATA_DIR: hookDir, RAILWAY_PUBLIC_DOMAIN: "aura.test" }, stdio: "ignore" });
    try {
      for (let i = 0; i < 80 && !hook; i++) await sleep(250);
      ok(hook?.url === "https://aura.test/api/telegram/webhook" && hook.secret_token?.length === 64, "webhook установлен на публичный адрес с секретом", hook?.url);
      const push = (id, text, secret = hook.secret_token) => fetch(`http://localhost:${port}/api/telegram/webhook`, { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ update_id: id, message: { text, chat: { id: 88, type: "private" }, from: {} } }) }).then((r) => r.status);
      const got = () => sent.filter((m) => m.chat_id === "88").length;
      ok((await push(1, "/start", "wrong")) === 403, "чужой запрос без секрета отклонён");
      dropSends = 2;
      ok((await push(2, "/start")) === 200, "сообщение принято");
      for (let i = 0; i < 50 && !got(); i++) await sleep(100);
      ok(got() === 1, "ответ доставлен, хотя связь оборвалась два раза", got());
      await push(2, "/start"); await push(3, "/id");
      for (let i = 0; i < 30 && got() < 2; i++) await sleep(100);
      await sleep(300);
      ok(got() === 2, "повторно присланное сообщение не обработано второй раз", got());
    } finally {
      second.kill(); await sleep(500);
      try { rmSync(hookDir, { recursive: true, force: true }); } catch {}
    }
  }

  console.log("\nПрочее");
  await admin(`/api/admin/washers/${nw.b.id}`, "PATCH", { is_active: false });
  ok((await bek("/api/washer/orders/today")).s === 401, "отключённый мойщик теряет доступ сразу");
  await admin("/api/admin/services/engine_wash", "DELETE");
  ok((await admin("/api/admin/orders?period=day")).b.orders.some((o) => o.services.some((s) => s.name === "Мойка двигателя")), "удаление услуги не портит историю");
  const p = await admin("/api/admin/promotions", "POST", { title: "Утро дешевле" });
  ok(p.s === 200 && (await guest("/")).b.includes("Утро дешевле"), "акция сразу появилась на сайте");
  ac.abort();
} catch (e) {
  failed++; console.error(e);
} finally {
  server.kill(); mock.closeAllConnections(); mock.close();
  await sleep(800);
  try { rmSync(dir, { recursive: true, force: true }); } catch {}
  if (failed) console.log("\nЖурнал сервера:\n" + log.slice(-3000));
  console.log(`\nПройдено ${passed}, ошибок ${failed}`);
  process.exit(failed ? 1 : 0);
}
