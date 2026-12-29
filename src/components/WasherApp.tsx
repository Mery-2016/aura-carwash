"use client";
import { ArrowLeft, Check, LogOut, Plus } from "lucide-react";
import { useState } from "react";
import { api, useLive } from "@/lib/client";
import { duration, LOCATION, plural, sum } from "@/lib/format";
import { fmtTime } from "@/lib/time";
import type { Order, Service } from "@/lib/types";
import { logout, PhotoInput, Timer, useClock } from "./ui";

type Data = { me: { id: string; full_name: string }; now: string; orders: Order[]; busy_boxes: number[]; services: Service[]; earned: { sum: number; cars: number } };
type Result = { earnings: number; today: { sum: number; cars: number } };

const BIG = "min-h-16 w-full text-lg";
const pickCls = (on: boolean) => (on ? "border-garnet bg-garnet" : "border-[#5a666c]");

export function WasherApp() {
  const { data, error, reload, online } = useLive<Data>("/api/washer/orders/today", ["orders", "content"]);
  const [taking, setTaking] = useState<Order | "walk-in" | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  if (!data) return <main className="p-5 pt-10">{error ? <><p role="alert">{error}</p><button className={`btn btn-lamp mt-6 ${BIG}`} onClick={reload}>Повторить</button></> : <p className="text-steel">Загружаем заказы</p>}</main>;

  if (result)
    return (
      <main className="mx-auto flex min-h-dvh max-w-[560px] flex-col px-5 pt-16 pb-5">
        <div className="tube strike" style={{ "--h": "6px" } as React.CSSProperties} />
        <p className="mt-10 text-xl">Вы заработали</p>
        <p className="num mt-1 text-[clamp(2.5rem,13vw,4rem)] leading-tight">+{sum(result.earnings)}</p>
        <p className="mt-10 text-xl text-steel">Всего за сегодня</p>
        <p className="num text-3xl">{sum(result.today.sum)}</p>
        <p className="mt-1 text-steel">{result.today.cars} {plural(result.today.cars, "машина", "машины", "машин")}</p>
        <button className={`btn btn-lamp mt-auto ${BIG}`} onClick={() => setResult(null)}>К заказам</button>
      </main>
    );

  const active = data.orders.find((o) => o.status === "IN_PROGRESS");
  if (active) return <Active key={active.id} order={active} data={data} onDone={(r) => { setResult(r); void reload(); }} reload={reload} />;
  if (taking) return <Take order={taking === "walk-in" ? null : taking} data={data} onBack={() => setTaking(null)} onStarted={async () => { await reload(); setTaking(null); }} />;

  const waiting = data.orders.filter((o) => o.status === "NEW");
  const done = data.orders.filter((o) => o.status === "COMPLETED");
  return (
    <main className="mx-auto max-w-[560px] px-5 pt-5 pb-32">
      <header className="flex items-start justify-between">
        <div>
          <p className="text-steel">{data.me.full_name}</p>
          <p className="num mt-1 text-3xl">{sum(data.earned.sum)}</p>
          <p className="text-steel">за сегодня, {data.earned.cars} {plural(data.earned.cars, "машина", "машины", "машин")}</p>
        </div>
        <button onClick={logout} className="grid size-14 place-items-center" aria-label="Выйти"><LogOut strokeWidth={1.75} /></button>
      </header>
      {!online && <p role="status" className="mt-4 text-amber">Нет связи. Список может быть неполным.</p>}

      <h1 className="mt-10 text-[28px]">Заказы на сегодня</h1>
      {!waiting.length && <p className="mt-3 text-steel">Записей пока нет. Если клиент приехал сам, заведите заказ кнопкой внизу.</p>}
      <ul className="mt-5 space-y-4">
        {waiting.map((o) => (
          <li key={o.id} className="rounded-[4px] bg-wall p-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="num text-3xl">{fmtTime(o.scheduled_at!)}</p>
              <p className={o.washer_id ? "" : "text-steel"}>{o.washer_id ? "Назначен вам" : "Свободный"}</p>
            </div>
            <p className="mt-3 text-lg">{o.customer_name}{o.customer_phone && <>, <a className="link whitespace-nowrap" href={`tel:${o.customer_phone}`}>{o.customer_phone}</a></>}</p>
            <p className="mt-1 text-steel">{o.services.map((s) => s.name).join(", ")}. {sum(o.total_price)}, {duration(o.duration_minutes)}</p>
            <button className={`btn btn-line mt-4 !border-lamp ${BIG}`} onClick={() => setTaking(o)}>Взять</button>
          </li>
        ))}
      </ul>
      {done.length > 0 && (
        <>
          <h2 className="mt-12 !text-[22px]">Готово</h2>
          <ul className="mt-3 divide-y divide-seam">
            {done.map((o) => (
              <li key={o.id} className="flex justify-between gap-4 py-4"><span>{fmtTime(o.completed_at!)}, {o.services.map((s) => s.name).join(", ")}</span><span className="num whitespace-nowrap">+{sum(o.washer_earnings ?? 0)}</span></li>
            ))}
          </ul>
        </>
      )}
      <div className="fixed inset-x-0 bottom-0 border-t border-seam bg-bay p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <button className={`btn btn-lamp mx-auto max-w-[528px] !flex ${BIG}`} onClick={() => setTaking("walk-in")}><Plus />Новый клиент без записи</button>
      </div>
    </main>
  );
}

function ServicePicker({ services, picked, onToggle, disabled }: { services: { id: string; name: string; price: number }[]; picked: string[]; onToggle: (id: string) => void; disabled?: boolean }) {
  return (
    <div className="grid gap-2">
      {services.map((s) => {
        const on = picked.includes(s.id);
        return (
          <label key={s.id} className={`flex min-h-16 items-center gap-4 rounded-[4px] border px-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-lamp ${pickCls(on)}`}>
            <input type="checkbox" className="sr-only" checked={on} disabled={disabled} onChange={() => onToggle(s.id)} />
            <span className={`grid size-7 shrink-0 place-items-center rounded-[4px] border ${on ? "border-lamp" : "border-[#5a666c]"}`}>{on && <Check size={20} />}</span>
            <span className="flex-1 text-lg leading-tight">{s.name}</span>
            <span className="num whitespace-nowrap">{sum(s.price)}</span>
          </label>
        );
      })}
    </div>
  );
}

function LocationPicker({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {Object.entries(LOCATION).map(([k, label]) => <button type="button" key={k} disabled={disabled} aria-pressed={value === k} onClick={() => onChange(k)} className={`min-h-16 rounded-[4px] border px-3 text-lg leading-tight ${pickCls(value === k)}`}>{label}</button>)}
    </div>
  );
}

/** Прайс плюс услуги из заказа: у них остаётся цена, названная при записи */
function priced(services: Service[], order: Order | null) {
  const own = (order?.services ?? []).filter((s) => s.service_id).map((s) => ({ id: s.service_id!, name: s.name, price: s.price }));
  return [...services.map((s) => own.find((o) => o.id === s.id) ?? s), ...own.filter((o) => !services.some((s) => s.id === o.id))];
}

function Take({ order, data, onBack, onStarted }: { order: Order | null; data: Data; onBack: () => void; onStarted: () => Promise<void> }) {
  const [box, setBox] = useState(0);
  const [photo, setPhoto] = useState("");
  const [picked, setPicked] = useState<string[]>(order?.services.flatMap((s) => s.service_id ?? []) ?? []);
  const [where, setWhere] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const list = priced(data.services, order);
  const total = list.filter((s) => picked.includes(s.id)).reduce((n, s) => n + s.price, 0);
  const missing = !box ? "Выберите бокс" : !photo ? "Сфотографируйте машину" : !picked.length ? "Отметьте процедуры" : !where ? "Отметьте, где клиент" : "";

  async function start() {
    if (missing) return setError(missing);
    setBusy(true); setError("");
    try {
      await api(order ? `/api/washer/orders/${order.id}/start` : "/api/washer/orders/walk-in", "POST", { box_id: box, service_ids: picked, client_location: where, car_photo_url: photo, customer_name: name, customer_phone: phone });
      await onStarted();
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-[560px] px-5 pt-3 pb-52">
      <button className="-ml-3 flex min-h-14 items-center gap-2 px-3" onClick={onBack}><ArrowLeft strokeWidth={1.75} />К заказам</button>
      <h1 className="mt-2 text-[28px] leading-tight">{order ? `${order.customer_name}, ${fmtTime(order.scheduled_at!)}` : "Клиент без записи"}</h1>

      <h2 className="mt-8 mb-3 !text-xl">Бокс</h2>
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3].map((n) => {
          const taken = data.busy_boxes.includes(n);
          return <button key={n} disabled={taken} aria-pressed={box === n} aria-label={`Бокс ${n}${taken ? ", занят" : ""}`} onClick={() => setBox(n)} className={`min-h-20 rounded-[4px] border disabled:opacity-45 ${pickCls(box === n && !taken)}`}><span className="num block text-2xl">{n}</span><span className="text-sm">{taken ? "занят" : "свободен"}</span></button>;
        })}
      </div>

      <h2 className="mt-8 mb-3 !text-xl">Машина</h2>
      <PhotoInput camera value={photo} onChange={setPhoto} label="Сфотографировать машину" />

      <h2 className="mt-8 mb-3 !text-xl">Процедуры</h2>
      <ServicePicker services={list} picked={picked} onToggle={(id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))} />

      <h2 className="mt-8 mb-3 !text-xl">Где клиент</h2>
      <LocationPicker value={where} onChange={setWhere} />

      {!order && (
        <div className="mt-8 grid gap-4">
          <label><span className="label">Имя клиента, можно пропустить</span><input className="field min-h-14" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
          <label><span className="label">Телефон, можно пропустить</span><input className="field min-h-14" type="tel" value={phone} placeholder="+998 90 123 45 67" onChange={(e) => setPhone(e.target.value)} /></label>
        </div>
      )}
      <div className="fixed inset-x-0 bottom-0 border-t border-seam bg-wall p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-[528px]">
          <p className="flex items-baseline justify-between"><span className="text-steel">Сумма</span><span className="num text-2xl">{sum(total)}</span></p>
          {error && <p role="alert" className="mt-1 text-garnet-lit">{error}</p>}
          <button className={`btn btn-lamp mt-3 ${BIG}`} disabled={busy} onClick={start}>{busy ? "Сохраняем" : "Взял в работу"}</button>
        </div>
      </div>
    </main>
  );
}

function Active({ order, data, onDone, reload }: { order: Order; data: Data; onDone: (r: Result) => void; reload: () => Promise<void> }) {
  const now = useClock(data.now);
  const [edit, setEdit] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const picked = order.services.flatMap((s) => s.service_id ?? []);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await fn(); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }
  const patch = (body: object) => run(async () => { await api(`/api/washer/orders/${order.id}`, "PATCH", body); await reload(); });

  return (
    <main className="mx-auto max-w-[560px] px-5 pt-6 pb-52">
      <div className="tube" style={{ "--h": "5px" } as React.CSSProperties} />
      <div className="mt-6 flex items-baseline justify-between">
        <h1 className="text-[28px]">Бокс {order.box_id}</h1>
        <span className="text-[34px]"><Timer from={order.started_at!} now={now} /></span>
      </div>
      {order.car_photo_url && <img src={order.car_photo_url} alt="Машина клиента" className="mt-4 aspect-[16/10] w-full rounded-[4px] object-cover" />}
      <p className="mt-4 text-lg">{order.customer_name}{order.customer_phone && <>, <a className="link" href={`tel:${order.customer_phone}`}>{order.customer_phone}</a></>}</p>

      <div className="mt-8 mb-3 flex items-center justify-between">
        <h2 className="!text-xl">Процедуры</h2>
        <button className="link min-h-12 px-2" onClick={() => setEdit(!edit)}>{edit ? "Готово с правкой" : "Изменить"}</button>
      </div>
      {edit ? (
        <ServicePicker services={priced(data.services, order)} picked={picked} disabled={busy} onToggle={(id) => patch({ service_ids: picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id] })} />
      ) : (
        <ul className="divide-y divide-seam">{order.services.map((s) => <li key={s.name} className="flex justify-between gap-4 py-3 text-lg"><span>{s.name}</span><span className="num whitespace-nowrap">{sum(s.price)}</span></li>)}</ul>
      )}
      <h2 className="mt-8 mb-3 !text-xl">Где клиент</h2>
      <LocationPicker value={order.client_location ?? ""} disabled={busy} onChange={(v) => patch({ client_location: v })} />

      <div className="fixed inset-x-0 bottom-0 border-t border-seam bg-wall p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-[528px]">
          <p className="flex items-baseline justify-between"><span className="text-steel">{sure ? "Закрыть заказ и освободить бокс?" : "Сумма"}</span><span className="num text-2xl">{sum(order.total_price)}</span></p>
          {error && <p role="alert" className="mt-1 text-garnet-lit">{error}</p>}
          {sure ? (
            <div className="mt-3 grid grid-cols-[1fr_2fr] gap-3">
              <button className={`btn btn-line ${BIG}`} onClick={() => setSure(false)}>Нет</button>
              <button className={`btn btn-lamp ${BIG}`} disabled={busy} onClick={() => run(async () => onDone(await api<Result>(`/api/washer/orders/${order.id}/complete`, "POST")))}>Да, уехала</button>
            </div>
          ) : (
            <button className={`btn btn-lamp mt-3 ${BIG}`} disabled={busy} onClick={() => setSure(true)}>Готово, машина уехала</button>
          )}
        </div>
      </div>
    </main>
  );
}
