"use client";
import { MapPin, MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useEvents } from "@/lib/client";
import { duration, plural, sum } from "@/lib/format";
import type { Site } from "@/lib/site";
import { BeforeAfter } from "./BeforeAfter";
import { Booking } from "./Booking";
import { Chat } from "./Chat";
import { ServiceChip } from "./ServiceChip";
import { WashStage } from "./stage/WashStage";

export function Landing({ site, next }: { site: Site; next: string | null }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [booking, setBooking] = useState(false);
  const [chat, setChat] = useState(false);
  const [bar, setBar] = useState("text-lamp"); // шапка: прозрачная над сценой, дальше в цвет раздела
  useEvents((e) => (e.type === "content" || e.type === "reconnected") && router.refresh());

  const { content: c, services } = site;
  const chosen = useMemo(() => services.filter((s) => picked.includes(s.id)), [services, picked]);
  const total = chosen.reduce((n, s) => n + s.price, 0);
  const minutes = chosen.reduce((n, s) => n + s.duration_minutes, 0);
  const longest = Math.max(...services.map((s) => s.duration_minutes), 1);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const book = () => (chosen.length ? setBooking(true) : document.getElementById("services")?.scrollIntoView());
  const tel = `tel:${c.phone.replace(/[^+\d]/g, "")}`;

  useEffect(() => {
    const el = document.getElementById("day")!;
    // дневной свет закрывает экран раньше, чем светлая часть доходит до шапки
    const check = () => { const edge = document.querySelector("#top[data-flat]") ? 40 : innerHeight + 8, r = el.getBoundingClientRect(); setBar(r.top > edge ? "text-lamp" : r.bottom > 40 ? "bg-day text-ink" : "bg-bay text-lamp"); };
    check();
    addEventListener("scroll", check, { passive: true });
    return () => removeEventListener("scroll", check);
  }, []);

  return (
    <>
      <header className={`fixed inset-x-0 top-0 z-20 transition-colors duration-300 ${bar}`}>
        <div className="wrap flex h-16 items-center justify-between gap-6 md:h-[76px]">
          <a href="#top" className="font-display text-xl font-medium tracking-[-0.03em]">AURA<span className="max-sm:hidden"> <span className="font-light">Detail &amp; Wash</span></span></a>
          <nav className="ml-auto hidden gap-8 text-[15px] md:flex" aria-label="Разделы">
            <a className="link" href="#services">Цены</a>
            <a className="link" href="#work">До и после</a>
            <a className="link" href="#route">Как доехать</a>
          </nav>
          <button onClick={book} className={`btn !min-h-11 !px-4 ${bar.includes("ink") ? "btn-ink" : "btn-lamp"}`}>Записаться</button>
        </div>
      </header>

      <main className={chosen.length ? "pb-20" : ""}>
        <WashStage title={c.hero_title} photo={c.hero_image}>
          <div className="wrap flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-16">
            <div>
              <p className="max-w-[40ch] md:text-lg">{c.hero_subtitle}</p>
              <button className="btn btn-lamp mt-5 w-full sm:w-auto" onClick={book}>Записаться за 1 минуту</button>
            </div>
            <p className="text-sm text-lamp/80 max-md:pr-14 md:mb-14 md:text-right md:text-[15px]">
              {next && <>Ближайшее свободное время: <span className="text-white">{next}</span><br /></>}
              {c.address}, каждый день 8:00–21:00
            </p>
          </div>
        </WashStage>

        <div id="day" className="bg-day text-ink">
          <section id="services" className="wrap scroll-mt-16 pt-16 pb-28 md:pt-24 md:pb-44">
            <div className="grid gap-4 md:grid-cols-[1.4fr_1fr] md:items-end">
              <h2 className="display">Услуги и цены</h2>
              <p className="max-w-[46ch] text-ash">Отметьте всё, что нужно машине. Полоса показывает, сколько времени она пробудет в боксе.</p>
            </div>
            <ul className="rise mt-10 grid gap-3 md:mt-14 md:grid-cols-6 md:gap-4">
              {services.map((s, i) => <ServiceChip key={s.id} s={s} longest={longest} wide={i < [0, 4, 2][services.length % 3]} on={picked.includes(s.id)} toggle={() => toggle(s.id)} />)}
            </ul>
            {!services.length && <p className="py-10 text-ash">Прайс сейчас обновляется. Позвоните нам: {c.phone}</p>}
          </section>

          {site.promotions.length > 0 && (
            <section className="wrap pb-28 md:pb-44" aria-labelledby="promo">
              <h2 id="promo" className="display">Акции</h2>
              {site.promotions.map((p) => (
                <article key={p.id} className="mt-10 grid gap-6 md:grid-cols-2 md:items-center md:gap-16">
                  {p.image_url && <img src={p.image_url} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />}
                  <div className={p.image_url ? "" : "md:col-span-2"}>
                    <h3 className="text-2xl leading-tight md:text-[34px]">{p.title}</h3>
                    <p className="mt-3 max-w-[60ch] whitespace-pre-line text-ash">{p.description}</p>
                  </div>
                </article>
              ))}
            </section>
          )}

          {site.gallery.length > 0 && <BeforeAfter items={site.gallery} />}

          {site.reviews.length > 0 && (
            <section className="wrap py-28 md:py-44" aria-labelledby="reviews">
              <h2 id="reviews" className="sr-only">Отзывы</h2>
              <div className="grid gap-14 md:grid-cols-12 md:gap-x-10 md:gap-y-20">
                {site.reviews.map((r, i) => (
                  <figure key={r.id} className={i === 0 ? "md:col-span-12" : i % 2 ? "md:col-span-5" : "md:col-span-5 md:col-start-8"}>
                    <blockquote className={i === 0 ? "font-display text-[clamp(1.9rem,5.4vw,4.75rem)] leading-[1.04] font-medium tracking-[-0.045em]" : "text-lg md:text-[22px] md:leading-snug"}>{r.text}</blockquote>
                    <figcaption className="mt-5 text-[15px] text-ash">{r.author}{r.car && `, ${r.car}`}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}
        </div>

        <section id="route" className="relative isolate overflow-hidden bg-bay">
          <img src="/3d/drops.webp" alt="" loading="lazy" className="drift absolute inset-x-0 -top-[10%] -z-10 h-[120%] w-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#0c0f11] via-[#0c0f11]/80 to-[#0c0f11]/20 max-md:bg-[#0c0f11]/75" />
          <div className="wrap grid gap-12 py-24 md:min-h-[86svh] md:grid-cols-[1.5fr_1fr] md:content-center md:py-32">
            <div>
              <h2 className="display">Как доехать</h2>
              <p className="mt-6 max-w-[22ch] font-display text-2xl leading-snug font-light md:text-[34px]">{c.address}</p>
              {c.landmark && <p className="mt-2 text-lamp/80">{c.landmark}</p>}
              <div className="mt-8 flex flex-wrap gap-3">
                {c.yandex_url && <a className="btn btn-lamp" href={c.yandex_url} target="_blank" rel="noreferrer"><MapPin size={18} strokeWidth={1.75} />Яндекс Карты</a>}
                {c.gis_url && <a className="btn border border-lamp/60 hover:border-white" href={c.gis_url} target="_blank" rel="noreferrer"><MapPin size={18} strokeWidth={1.75} />2ГИС</a>}
              </div>
            </div>
            <dl className="space-y-6 self-end">
              <div><dt className="text-sm text-lamp/75">Работаем</dt><dd className="num text-xl">Каждый день 8:00–21:00</dd></div>
              <div><dt className="text-sm text-lamp/75">Телефон</dt><dd className="num text-xl"><a className="link" href={tel}>{c.phone}</a></dd></div>
              {c.telegram_url && <div><dt className="text-sm text-lamp/75">Telegram</dt><dd className="text-xl"><a className="link" href={c.telegram_url} target="_blank" rel="noreferrer">Написать помощнику</a></dd></div>}
            </dl>
          </div>
        </section>
      </main>

      <footer className="wrap flex flex-wrap justify-between gap-x-10 gap-y-3 pt-8 pb-28 text-sm text-steel md:pb-8">
        <p>AURA Detail &amp; Wash. Учебный проект: мойка и отзывы вымышлены.<br />3D-модель: <a className="link" href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept" target="_blank" rel="noreferrer">Car Concept</a>, Eric Chadwick, Darmstadt Graphics Group GmbH, <a className="link" href="https://creativecommons.org/licenses/by/4.0/deed.ru" target="_blank" rel="noreferrer">CC BY 4.0</a>, материалы изменены.</p>
        <a className="link md:mr-40" href="/login">Вход для сотрудников</a>
      </footer>

      {chosen.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-seam bg-wall pb-[env(safe-area-inset-bottom)] transition-transform duration-300 ease-(--ease-move) starting:translate-y-full">
          <div className="wrap flex items-center justify-between gap-4 py-3">
            <p className="leading-tight" aria-live="polite">
              <span className="num block text-lg">{sum(total)}</span>
              <span className="text-sm text-steel">{chosen.length} {plural(chosen.length, "услуга", "услуги", "услуг")}, {duration(minutes)}</span>
            </p>
            <button className="btn btn-lamp" onClick={() => setBooking(true)}>Выбрать время</button>
          </div>
        </div>
      )}

      {!chat && (
        <button onClick={() => setChat(true)} aria-label="Спросить помощника" className={`fixed right-5 z-20 flex h-12 min-w-12 items-center justify-center gap-2 rounded-[4px] border border-[#5a666c] bg-wall px-3 font-medium hover:border-lamp md:px-4 ${chosen.length ? "bottom-[92px]" : "bottom-5"}`}>
          <MessageCircle size={20} strokeWidth={1.75} /><span className="max-md:sr-only">Спросить</span>
        </button>
      )}
      {chat && <Chat onClose={() => setChat(false)} />}
      <Booking open={booking} onClose={() => setBooking(false)} onBooked={() => setPicked([])} services={chosen} total={total} minutes={minutes} content={c} />
    </>
  );
}
