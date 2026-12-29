"use client";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { duration, sum } from "@/lib/format";
import { addDays, at, fmtTime, fmtWhen, localDate } from "@/lib/time";
import type { Service } from "@/lib/types";

type Props = { open: boolean; onClose: () => void; onBooked: () => void; services: Service[]; total: number; minutes: number; content: Record<string, string> };
type Done = { scheduled_at: string; total_price: number; services: { name: string }[] };

const PARTS: [string, number, number][] = [["Утро", 0, 12], ["День", 12, 17], ["Вечер", 17, 24]];
const hour = (iso: string) => Number(fmtTime(iso).slice(0, 2));

export function Booking({ open, onClose, onBooked, services, total, minutes, content }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slot, setSlot] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [tick, setTick] = useState(0);
  const auto = useRef(false);

  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) {
      setDone(null); setError(""); setSlot(""); setSlots(null); setDate(localDate()); setTick((t) => t + 1);
      auto.current = true;
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open || !date || !minutes) return;
    let live = true;
    api<string[]>(`/api/slots?date=${date}&duration=${minutes}`)
      .then((s) => {
        if (!live) return;
        // сегодня мест уже нет — сразу показываем завтра
        if (!s.length && auto.current && date === localDate()) { auto.current = false; setDate(addDays(date, 1)); return; }
        auto.current = false;
        setSlots(s);
        setSlot((cur) => (s.includes(cur) ? cur : ""));
      })
      .catch((e) => live && (setSlots([]), setError(e.message)));
    return () => { live = false; };
  }, [open, date, minutes, tick]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!slot) return setError("Выберите время");
    setBusy(true); setError("");
    try {
      setDone(await api<Done>("/api/orders", "POST", { customer_name: name, customer_phone: phone, service_ids: services.map((s) => s.id), scheduled_at: slot }));
      onBooked();
    } catch (err: any) {
      setError(err.message);
      setTick((t) => t + 1);
    } finally {
      setBusy(false);
    }
  }

  const today = localDate();
  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="booking-title">
      <div className="flex min-h-full flex-col px-5 pt-5 pb-[max(20px,env(safe-area-inset-bottom))] md:px-8 md:pt-8">
        <div className="flex items-start justify-between gap-4">
          <h2 id="booking-title" className="!text-[28px]">{done ? "Вы записаны" : "Когда вам удобно"}</h2>
          <button onClick={onClose} className="-mt-2 -mr-3 grid size-12 shrink-0 place-items-center" aria-label="Закрыть"><X strokeWidth={1.75} /></button>
        </div>

        {done ? (
          <div className="mt-10">
            <div className="tube strike" style={{ "--h": "5px" } as React.CSSProperties} />
            <p className="mt-8 font-display text-[34px] leading-tight font-light first-letter:uppercase">{fmtWhen(done.scheduled_at)}</p>
            <p className="mt-4">{done.services.map((s) => s.name).join(", ")}</p>
            <p className="num mt-1 text-xl">{sum(done.total_price)}</p>
            <p className="mt-6 text-steel">{content.address}. Если планы изменятся, позвоните: {content.phone}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button className="btn btn-lamp" onClick={onClose}>Понятно</button>
              {content.yandex_url && <a className="btn btn-line" href={content.yandex_url} target="_blank" rel="noreferrer">Как доехать</a>}
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 flex flex-1 flex-col">
            <div className="-mx-5 flex shrink-0 gap-2 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:-mx-8 md:px-8" role="group" aria-label="День">
              {Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((d, i) => {
                const on = d === date;
                return (
                  <button type="button" key={d} aria-pressed={on} onClick={() => { auto.current = false; setDate(d); setError(""); }} className={`min-h-14 min-w-[74px] shrink-0 rounded-[4px] border px-2 text-center leading-tight ${on ? "border-garnet bg-garnet" : "border-seam hover:border-steel"}`}>
                    <span className="num block text-lg">{Number(d.slice(8))}</span>
                    <span className={`text-xs ${on ? "" : "text-steel"}`}>{i === 0 ? "сегодня" : i === 1 ? "завтра" : at(d, 720).toLocaleDateString("ru-RU", { weekday: "short", timeZone: "Asia/Tashkent" })}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 min-h-[200px]">
              {slots?.length === 0 && <p className="text-steel">На этот день нет свободного окна на {duration(minutes)}. Выберите другой день.</p>}
              {slots && PARTS.map(([label, a, b]) => {
                const list = slots.filter((s) => hour(s) >= a && hour(s) < b);
                return list.length > 0 && (
                  <fieldset key={label} className="mb-4">
                    <legend className="mb-2 text-sm text-steel">{label}</legend>
                    <div className="grid grid-cols-4 gap-2">
                      {list.map((s) => (
                        <button type="button" key={s} aria-pressed={slot === s} onClick={() => { setSlot(s); setError(""); }} className={`num min-h-12 rounded-[4px] border ${slot === s ? "border-garnet bg-garnet" : "border-seam hover:border-steel"}`}>{fmtTime(s)}</button>
                      ))}
                    </div>
                  </fieldset>
                );
              })}
            </div>

            <div className="mt-2 grid gap-4">
              <label><span className="label">Имя</span><input className="field" required maxLength={80} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label><span className="label">Телефон</span><input className="field" required type="tel" inputMode="tel" autoComplete="tel" placeholder="+998 90 123 45 67" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
            </div>

            <div className="sticky bottom-0 mt-auto bg-wall pt-5 pb-1">
              {error && <p role="alert" className="mb-3 text-garnet-lit">{error}</p>}
              <button className="btn btn-lamp w-full" disabled={busy}>{busy ? "Записываем" : slot ? `Записаться ${fmtWhen(slot)}` : "Записаться"}</button>
              <p className="mt-3 text-sm text-steel">{services.map((s) => s.name).join(", ")}. {sum(total)}, {duration(minutes)}</p>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
