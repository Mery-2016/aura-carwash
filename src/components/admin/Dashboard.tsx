"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useLive } from "@/lib/client";
import { LOCATION, plural, sum } from "@/lib/format";
import { fmtTime } from "@/lib/time";
import type { Order } from "@/lib/types";
import { Car, Foam, WasherFigure } from "../Car";
import { Sheet, Timer, useClock } from "../ui";

type Box = { id: number; name: string; order: Order | null };
type State = { now: string; boxes: Box[]; upcoming: Order[]; departed: Order[]; totals: { cars: number; revenue: number } };
type Left = { box: number; washer: string; earnings: number; at: string };

const DRIVE = { duration: 1.1, ease: [0.3, 0, 0.1, 1] as const };

export function Dashboard() {
  const [left, setLeft] = useState<Left | null>(null);
  const { data, error, reload, online } = useLive<State>("/api/admin/boxes/realtime", ["orders", "content"], (e) => e.type === "completed" && setLeft(e));
  const now = useClock(data?.now);
  const [photo, setPhoto] = useState("");
  useEffect(() => {
    if (!left) return;
    const t = setTimeout(() => setLeft(null), 12_000);
    return () => clearTimeout(t);
  }, [left]);

  if (!data) return error ? <p role="alert">{error} <button className="link" onClick={reload}>Повторить</button></p> : <p className="text-steel">Загружаем схему мойки</p>;
  const free = data.boxes.filter((b) => !b.order).length;
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
        <div>
          <h1 className="text-[30px] leading-tight md:text-4xl">Мойка сейчас</h1>
          <p className="mt-1 text-steel">{free ? `Свободно: ${free} из ${data.boxes.length}` : "Все боксы заняты"}</p>
        </div>
        <p className="text-steel">Сегодня: <span className="num text-lamp">{data.totals.cars}</span> {plural(data.totals.cars, "машина", "машины", "машин")}, <span className="num text-lamp">{sum(data.totals.revenue)}</span></p>
      </header>
      {!online && <p role="status" className="mt-4 text-amber">Нет связи с сервером. Схема обновится, когда связь вернётся.</p>}

      <section aria-label="Схема боксов" className="mt-6 grid overflow-hidden rounded-[4px] border border-seam xl:grid-cols-3">
        {data.boxes.map((b) => <Bay key={b.id} box={b} now={now} left={left?.box === b.id ? left : null} onPhoto={setPhoto} />)}
      </section>

      <div className="mt-10 grid gap-10 xl:grid-cols-2">
        <section>
          <h2 className="!text-2xl">Ждём сегодня</h2>
          {!data.upcoming.length && <p className="mt-3 text-steel">Записей на сегодня больше нет.</p>}
          <ul className="mt-3 divide-y divide-seam">
            {data.upcoming.map((o) => (
              <li key={o.id} className="grid grid-cols-[64px_1fr_auto] gap-3 py-3">
                <span className="num text-lg">{fmtTime(o.scheduled_at!)}</span>
                <span>{o.customer_name}<span className="block text-sm text-steel">{o.services.map((s) => s.name).join(", ")}. {o.washer_name ?? "Мойщик не назначен"}</span></span>
                <span className="num whitespace-nowrap">{sum(o.total_price)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="!text-2xl">Уехали сегодня</h2>
          {!data.departed.length && <p className="mt-3 text-steel">Здесь появятся готовые машины и заработок мойщиков.</p>}
          <ul className="mt-3 divide-y divide-seam">
            <AnimatePresence initial={false}>
              {data.departed.map((o) => (
                <motion.li key={o.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.32 }} className="grid grid-cols-[64px_1fr_auto] gap-3 py-3">
                  <span className="num text-lg">{fmtTime(o.completed_at!)}</span>
                  <span>Бокс {o.box_id}, {o.services.map((s) => s.name).join(", ")}<span className="block text-sm text-steel">{o.washer_name}: +{sum(o.washer_earnings ?? 0)}</span></span>
                  <span className="num whitespace-nowrap">{sum(o.total_price)}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      </div>
      <Sheet open={!!photo} onClose={() => setPhoto("")} title="Фото машины"><img src={photo || undefined} alt="Машина клиента" className="w-full" /></Sheet>
    </>
  );
}

function Bay({ box, now, left, onPhoto }: { box: Box; now: number; left: Left | null; onPhoto: (u: string) => void }) {
  const o = box.order;
  const still = useReducedMotion();
  return (
    <article className={`relative border-seam transition-colors duration-700 not-last:border-b xl:not-last:border-r xl:not-last:border-b-0 ${o ? "bg-[#1f2528]" : "bg-[#141719]"}`} aria-label={`${box.name}: ${o ? "занят" : "свободен"}`}>
      <div className="flex items-baseline justify-between px-5 pt-4">
        <h2 className="!text-xl">{box.name}</h2>
        {o ? <span className="text-2xl"><Timer from={o.started_at!} now={now} /></span> : <span className="text-steel">Свободен</span>}
      </div>
      <div className={`mx-5 mt-4 h-1 rounded-full ${o ? "tube strike" : "bg-seam"}`} />
      <div className="relative overflow-hidden">
        <svg viewBox="-30 20 1230 410" className="block w-full" aria-hidden>
          <rect x="-30" y="352" width="1230" height="80" fill={o ? "#2a3236" : "#1a1e20"} style={{ transition: "fill 700ms" }} />
          <path d="M-30 418H1200" stroke={o ? "#98a4aa" : "#30373b"} strokeWidth="5" strokeDasharray="70 46" />
          <AnimatePresence>
            {o && (
              <motion.g key={o.id} initial={still ? false : { x: -1300 }} animate={{ x: 0 }} exit={still ? { opacity: 0 } : { x: 1500 }} transition={{ ...DRIVE }}>
                <foreignObject x="0" y="92" width="1000" height="304"><Car className="block w-full" /></foreignObject>
              </motion.g>
            )}
            {o && (
              <motion.g key={`${o.id}-w`} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: still ? 0 : 0.95, duration: 0.3 } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                <Foam /><WasherFigure />
              </motion.g>
            )}
          </AnimatePresence>
        </svg>
        <AnimatePresence>
          {left && !o && (
            <motion.p role="status" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: still ? 0 : 0.8 } }} exit={{ opacity: 0 }} className="absolute inset-0 grid content-center px-5 text-center">
              <span>Машина уехала. {left.washer}:</span><span className="num text-3xl">+{sum(left.earnings)}</span>
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <div className="min-h-[92px] px-5 pt-4 pb-5">
        {o ? (
          <div className="grid grid-cols-[112px_1fr] gap-4">
            {o.car_photo_url ? <button onClick={() => onPhoto(o.car_photo_url!)} aria-label="Открыть фото машины"><img src={o.car_photo_url} alt="Машина клиента" className="aspect-[4/3] w-full rounded-[4px] object-cover" /></button> : <span className="text-sm text-steel">Без фото</span>}
            <div className="min-w-0">
              <p className="text-lg leading-tight font-medium">{o.washer_name}</p>
              <p className={`mt-1 text-sm ${o.client_location === "WAITING_IN_CAR" ? "text-amber" : "text-steel"}`}>{LOCATION[o.client_location ?? ""]}</p>
              <p className="mt-1 text-sm text-steel">Клиент: {o.customer_name}</p>
            </div>
            <ul className="col-span-2 text-[15px]">
              {o.services.map((s) => <li key={s.name} className="flex justify-between gap-3 py-0.5"><span>{s.name}</span><span className="whitespace-nowrap text-steel">{sum(s.price)}</span></li>)}
              <li className="mt-2 flex justify-between border-t border-[#465156] pt-2"><span>Сумма</span><span className="num text-lg">{sum(o.total_price)}</span></li>
            </ul>
          </div>
        ) : <p className="text-sm text-steel">Лампа загорится, когда мойщик возьмёт машину в работу.</p>}
      </div>
    </article>
  );
}
