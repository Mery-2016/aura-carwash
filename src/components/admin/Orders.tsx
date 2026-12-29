"use client";
import { useState } from "react";
import { api, useLive } from "@/lib/client";
import { LOCATION, plural, SOURCE, STATUS, sum } from "@/lib/format";
import { fmtDay, fmtTime, localDate } from "@/lib/time";
import type { Order, Washer } from "@/lib/types";
import { Sheet } from "../ui";

const PERIODS = [["day", "Сегодня"], ["week", "Неделя"], ["month", "Месяц"], ["custom", "Даты"]];

export function Orders() {
  const [period, setPeriod] = useState("day");
  const [from, setFrom] = useState(localDate());
  const [to, setTo] = useState(localDate());
  const { data, error, reload } = useLive<{ orders: Order[] }>(`/api/admin/orders?period=${period}${period === "custom" ? `&from=${from}&to=${to}` : ""}`, ["orders"]);
  const { data: washers } = useLive<Washer[]>("/api/admin/washers", []);
  const [openId, setOpenId] = useState("");
  const [fail, setFail] = useState("");
  const [sure, setSure] = useState(false);
  const orders = data?.orders ?? [];
  const o = orders.find((x) => x.id === openId);
  const done = orders.filter((x) => x.status === "COMPLETED");

  async function patch(id: string, body: object) {
    setFail("");
    try { await api(`/api/admin/orders/${id}`, "PATCH", body); await reload(); } catch (e: any) { setFail(e.message); }
  }
  const when = (x: Order) => x.completed_at ?? x.started_at ?? x.scheduled_at ?? x.created_at;

  return (
    <>
      <h1 className="text-[30px] md:text-4xl">Заказы</h1>
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <div className="flex rounded-[4px] border border-seam" role="group" aria-label="Период">
          {PERIODS.map(([k, label]) => <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k)} className={`min-h-12 px-3 sm:px-4 ${period === k ? "bg-lamp text-bay" : "text-steel hover:text-lamp"}`}>{label}</button>)}
        </div>
        {period === "custom" && (
          <div className="flex gap-2">
            <input type="date" aria-label="С даты" className="field" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
            <input type="date" aria-label="По дату" className="field" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} />
          </div>
        )}
      </div>
      <p className="mt-5 text-steel">{orders.length} {plural(orders.length, "заказ", "заказа", "заказов")}, готово {done.length} на <span className="num text-lamp">{sum(done.reduce((n, x) => n + x.total_price, 0))}</span>, мойщикам <span className="num text-lamp">{sum(done.reduce((n, x) => n + (x.washer_earnings ?? 0), 0))}</span></p>
      {error && <p role="alert" className="mt-4 text-garnet-lit">{error}</p>}
      {data && !orders.length && <p className="mt-8">За этот период заказов нет.</p>}

      <ul className="mt-6 border-t border-seam">
        {orders.map((x) => (
          <li key={x.id} className="border-b border-seam">
            <button onClick={() => { setOpenId(x.id); setFail(""); setSure(false); }} className="grid w-full grid-cols-[72px_1fr_auto] items-center gap-x-4 gap-y-1 py-3 text-left hover:bg-wall lg:grid-cols-[88px_120px_1.3fr_1.6fr_1.2fr_110px_150px]">
              {x.car_photo_url ? <img src={x.car_photo_url} alt="" loading="lazy" className="row-span-3 aspect-[4/3] w-full rounded-[4px] object-cover lg:row-span-1" /> : <span className="row-span-3 grid aspect-[4/3] place-items-center rounded-[4px] bg-wall text-xs text-steel lg:row-span-1">нет фото</span>}
              <span className="max-lg:order-1"><span className="num">{fmtTime(when(x))}</span> <span className="text-sm text-steel lg:block">{fmtDay(when(x))}</span></span>
              <span className="max-lg:order-3 max-lg:col-span-2">{x.customer_name}<span className="text-sm text-steel lg:block"> {SOURCE[x.source]}</span></span>
              <span className="text-[15px] max-lg:order-4 max-lg:col-span-2 max-lg:text-steel">{x.services.map((s) => s.name).join(", ")}<span className="block text-sm lg:hidden">{STATUS[x.status]}{x.washer_name ? `, ${x.washer_name}` : x.status === "NEW" ? ", мойщик не назначен" : ""}</span></span>
              <span className={`hidden lg:block ${x.washer_name ? "" : "text-amber"}`}>{x.washer_name ?? (x.status === "NEW" ? "Не назначен" : "")}</span>
              <span className={`hidden lg:block ${x.status === "CANCELLED" ? "text-steel" : ""}`}>{STATUS[x.status]}</span>
              <span className="num text-right whitespace-nowrap max-lg:order-2">{sum(x.total_price)}{x.washer_earnings !== null && <span className="hidden font-sans text-sm font-normal text-steel lg:block">мойщику {sum(x.washer_earnings)}</span>}</span>
            </button>
          </li>
        ))}
      </ul>

      <Sheet open={!!o} onClose={() => setOpenId("")} title={o?.customer_name ?? ""}>
        {o && (
          <div className="grid gap-5">
            {o.car_photo_url && <img src={o.car_photo_url} alt="Машина клиента" className="w-full rounded-[4px]" />}
            <dl className="grid grid-cols-[130px_1fr] gap-y-2">
              {([
                ["Статус", STATUS[o.status]],
                ["Телефон", o.customer_phone ? <a className="link" href={`tel:${o.customer_phone}`}>{o.customer_phone}</a> : "не указан"],
                ["Источник", SOURCE[o.source]],
                o.scheduled_at && ["Запись", `${fmtDay(o.scheduled_at)}, ${fmtTime(o.scheduled_at)}`],
                o.started_at && ["Начали", `${fmtDay(o.started_at)}, ${fmtTime(o.started_at)}, бокс ${o.box_id}`],
                o.completed_at && ["Закончили", `${fmtDay(o.completed_at)}, ${fmtTime(o.completed_at)}`],
                o.client_location && ["Клиент", LOCATION[o.client_location]],
              ].filter(Boolean) as [string, React.ReactNode][]).map(([k, v]) => <div key={k} className="contents"><dt className="text-steel">{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <ul className="border-t border-seam pt-3">
              {o.services.map((s) => <li key={s.name} className="flex justify-between py-1"><span>{s.name}</span><span className="num">{sum(s.price)}</span></li>)}
              <li className="mt-2 flex justify-between border-t border-seam pt-3"><span>Итого</span><span className="num text-xl">{sum(o.total_price)}</span></li>
              {o.washer_earnings !== null && <li className="flex justify-between pt-1 text-steel"><span>Мойщику</span><span className="num">{sum(o.washer_earnings)}</span></li>}
            </ul>
            {o.status === "NEW" || o.status === "IN_PROGRESS" ? (
              <>
                <label><span className="label">Мойщик</span>
                  <select className="field" value={o.washer_id ?? ""} onChange={(e) => patch(o.id, { washer_id: e.target.value })}>
                    {o.status === "NEW" && <option value="">Не назначен</option>}
                    {washers?.filter((w) => w.is_active || w.id === o.washer_id).map((w) => <option key={w.id} value={w.id}>{w.full_name}</option>)}
                  </select>
                </label>
                {fail && <p role="alert" className="text-garnet-lit">{fail}</p>}
                {sure ? (
                  <div className="flex flex-wrap items-center gap-3"><button className="btn btn-lamp" onClick={() => patch(o.id, { status: "CANCELLED" })}>Да, отменить</button><button className="btn btn-line" onClick={() => setSure(false)}>Оставить</button></div>
                ) : <button className="btn btn-line" onClick={() => setSure(true)}>Отменить заказ</button>}
              </>
            ) : <p>Мойщик: {o.washer_name ?? "не назначен"}</p>}
          </div>
        )}
      </Sheet>
    </>
  );
}
