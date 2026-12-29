"use client";
import { Check, MapPin, MessageCircle, Phone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useEvents } from "@/lib/client";
import { duration, plural, sum } from "@/lib/format";
import type { Site } from "@/lib/site";
import { BeforeAfter } from "./BeforeAfter";
import { Booking } from "./Booking";
import { Car } from "./Car";
import { Chat } from "./Chat";

export function Landing({ site, next }: { site: Site; next: string | null }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [booking, setBooking] = useState(false);
  const [chat, setChat] = useState(false);
  useEvents((e) => (e.type === "content" || e.type === "reconnected") && router.refresh());

  const { content: c, services } = site;
  const chosen = useMemo(() => services.filter((s) => picked.includes(s.id)), [services, picked]);
  const total = chosen.reduce((n, s) => n + s.price, 0);
  const minutes = chosen.reduce((n, s) => n + s.duration_minutes, 0);
  const longest = Math.max(...services.map((s) => s.duration_minutes), 1);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <>
      <header className="absolute inset-x-0 top-0 z-10">
        <div className="wrap flex h-16 items-center justify-between md:h-20">
          <a href="#top" className="font-display text-lg font-medium tracking-tight">AURA <span className="font-light text-steel">Detail &amp; Wash</span></a>
          <nav className="hidden gap-8 text-[15px] md:flex" aria-label="Разделы">
            <a className="link" href="#services">Цены</a>
            <a className="link" href="#work">До и после</a>
            <a className="link" href="#route">Как доехать</a>
          </nav>
          <a href={`tel:${c.phone.replace(/[^+\d]/g, "")}`} className="grid size-12 place-items-center md:hidden" aria-label={`Позвонить ${c.phone}`}><Phone size={20} strokeWidth={1.75} /></a>
        </div>
      </header>

      <main id="top" className={chosen.length ? "pb-28" : ""}>
        <section className="relative flex min-h-[100svh] flex-col overflow-hidden pt-20 md:pt-32">
          <div className="wrap relative z-[1] grid gap-6 md:grid-cols-[1.5fr_1fr] md:items-end md:gap-16">
            <h1 className="text-[clamp(2.5rem,6.6vw,5.25rem)] leading-[1.02] tracking-[-0.03em]">{c.hero_title}</h1>
            <div>
              <p className="max-w-[42ch] text-lamp/85">{c.hero_subtitle}</p>
              <button className="btn btn-lamp mt-5 w-full sm:w-auto" onClick={() => (chosen.length ? setBooking(true) : document.getElementById("services")?.scrollIntoView())}>
                Записаться за 1 минуту
              </button>
              <p className="mt-4 text-sm text-steel">
                {next && <>Ближайшее свободное время: <span className="text-lamp">{next}</span><br /></>}
                {c.address}, каждый день 8:00–21:00
              </p>
            </div>
          </div>
          {c.hero_image ? (
            <img src={c.hero_image} alt="" className="lit mt-10 min-h-0 w-full flex-1 object-cover" />
          ) : (
            <HeroScene />
          )}
        </section>

        <section id="services" className="wrap scroll-mt-6 py-24 md:py-40">
          <h2>Услуги и цены</h2>
          <p className="mt-3 max-w-[52ch] text-steel">Отметьте всё, что нужно. Полоса показывает, сколько времени машина пробудет в боксе.</p>
          <ul className="mt-10 border-t border-seam">
            {services.map((s) => {
              const on = picked.includes(s.id);
              return (
                <li key={s.id} className="border-b border-seam">
                  <label className="group grid grid-cols-[28px_1fr_auto] items-start gap-x-4 gap-y-3 py-6 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-lamp md:grid-cols-[28px_1.3fr_1fr_190px] md:items-center md:gap-x-8">
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(s.id)} />
                    <span className={`mt-0.5 grid size-7 place-items-center rounded-[4px] border transition-colors duration-150 md:mt-0 ${on ? "border-garnet bg-garnet" : "border-[#5a666c] group-hover:border-lamp"}`}>
                      {on && <Check size={18} strokeWidth={2.25} />}
                    </span>
                    <span>
                      <span className="block font-display text-lg leading-snug md:text-[22px]">{s.name}</span>
                      <span className="mt-1 block text-sm text-steel">{s.description}</span>
                    </span>
                    <span className="num whitespace-nowrap text-right text-lg md:order-last md:text-2xl">{sum(s.price)}</span>
                    <span className="col-span-2 col-start-2 flex items-center gap-3 md:col-span-1 md:col-start-auto">
                      <span className="relative h-[5px] flex-1 rounded-full bg-seam/60">
                        <span className="absolute inset-y-0 left-0 overflow-hidden rounded-full bg-steel transition-colors group-hover:bg-lamp" style={{ width: `${(s.duration_minutes / longest) * 100}%` }}>
                          <span className="absolute inset-0 origin-left bg-[#c92c4b] transition-transform duration-300 ease-(--ease-move)" style={{ transform: `scaleX(${on ? 1 : 0})` }} />
                        </span>
                      </span>
                      <span className="w-[68px] text-right text-sm text-steel">{duration(s.duration_minutes)}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {!services.length && <p className="py-10 text-steel">Прайс сейчас обновляется. Позвоните нам: {c.phone}</p>}
          {!chosen.length && services.length > 0 && <p className="mt-6 text-steel">Выберите услугу, и мы покажем свободное время.</p>}
        </section>

        {site.promotions.length > 0 && (
          <section className="wrap pb-24 md:pb-40" aria-labelledby="promo">
            <h2 id="promo">Акции</h2>
            {site.promotions.map((p) => (
              <article key={p.id} className="mt-10 grid gap-6 md:grid-cols-2 md:items-center md:gap-16">
                {p.image_url && <img src={p.image_url} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />}
                <div className={p.image_url ? "" : "md:col-span-2"}>
                  <h3 className="text-2xl leading-tight md:text-[34px]">{p.title}</h3>
                  <p className="mt-3 max-w-[60ch] whitespace-pre-line text-steel">{p.description}</p>
                </div>
              </article>
            ))}
          </section>
        )}

        {site.gallery.length > 0 && <BeforeAfter items={site.gallery} />}

        {site.reviews.length > 0 && (
          <section className="wrap py-24 md:py-40" aria-labelledby="reviews">
            <h2 id="reviews">Отзывы</h2>
            <div className="mt-10 grid gap-12 md:grid-cols-[1.6fr_1fr] md:gap-x-20">
              {site.reviews.map((r, i) => (
                <figure key={r.id} className={i === 0 ? "md:row-span-2" : ""}>
                  <blockquote className={i === 0 ? "font-display text-2xl leading-snug font-light md:text-[40px] md:leading-[1.2]" : "text-lg"}>{r.text}</blockquote>
                  <figcaption className="mt-4 text-sm text-steel">{r.author}{r.car && `, ${r.car}`}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        <section id="route" className="bg-wall">
          <div className="wrap grid gap-10 py-20 md:grid-cols-[1.5fr_1fr] md:py-28">
            <div>
              <h2>Как доехать</h2>
              <p className="mt-6 font-display text-xl font-light md:text-[28px] md:leading-snug">{c.address}</p>
              {c.landmark && <p className="mt-2 text-steel">{c.landmark}</p>}
              <div className="mt-8 flex flex-wrap gap-3">
                {c.yandex_url && <a className="btn btn-line" href={c.yandex_url} target="_blank" rel="noreferrer"><MapPin size={18} strokeWidth={1.75} />Яндекс Карты</a>}
                {c.gis_url && <a className="btn btn-line" href={c.gis_url} target="_blank" rel="noreferrer"><MapPin size={18} strokeWidth={1.75} />2ГИС</a>}
              </div>
            </div>
            <dl className="space-y-6 self-end">
              <div><dt className="text-sm text-steel">Работаем</dt><dd className="num text-xl">Каждый день 8:00–21:00</dd></div>
              <div><dt className="text-sm text-steel">Телефон</dt><dd className="num text-xl"><a className="link" href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}>{c.phone}</a></dd></div>
              {c.telegram_url && <div><dt className="text-sm text-steel">Telegram</dt><dd><a className="link" href={c.telegram_url} target="_blank" rel="noreferrer">Написать помощнику</a></dd></div>}
            </dl>
          </div>
        </section>
      </main>

      <footer className="wrap flex flex-wrap justify-between gap-4 pt-8 pb-28 text-sm text-steel md:pb-8">
        <p>AURA Detail &amp; Wash. Учебный проект: мойка и отзывы вымышлены.</p>
        <a className="link md:mr-40" href="/login">Вход для сотрудников</a>
      </footer>

      {chosen.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-seam bg-wall pb-[env(safe-area-inset-bottom)]">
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
        <button onClick={() => setChat(true)} className={`fixed right-5 z-20 flex h-12 items-center gap-2 rounded-[4px] border border-[#5a666c] bg-wall px-4 font-medium hover:border-lamp ${chosen.length ? "bottom-[92px]" : "bottom-5"}`}>
          <MessageCircle size={20} strokeWidth={1.75} /><span className={chosen.length ? "sr-only md:not-sr-only" : ""}>Спросить</span>
        </button>
      )}
      {chat && <Chat onClose={() => setChat(false)} />}
      <Booking open={booking} onClose={() => setBooking(false)} onBooked={() => setPicked([])} services={chosen} total={total} minutes={minutes} content={c} />
    </>
  );
}

function HeroScene() {
  return (
    <div className="relative mt-8 flex flex-1 flex-col justify-end md:mt-4" aria-hidden>
      <div className="absolute inset-x-0 top-0 mx-auto flex w-[min(1180px,94vw)] flex-col items-center gap-4 md:gap-6">
        {[["62%", 2, 360], ["80%", 3, 180], ["100%", 5, 0]].map(([w, h, d]) => (
          <div key={w} className="tube strike" style={{ width: w, "--h": `${h}px`, "--d": `${d}ms` } as React.CSSProperties} />
        ))}
      </div>
      <div className="lit absolute inset-x-0 top-10 bottom-0" style={{ background: "radial-gradient(ellipse 62% 70% at 50% 0%, rgb(190 216 226 / .13), transparent 72%)" }} />
      <div className="relative mt-24">
        <div className="absolute inset-x-0 bottom-0 h-[34%]" style={{ background: "linear-gradient(#1c2124, #121517)" }} />
        <div className="lit relative mx-auto w-[158vw] max-w-[1080px] max-md:-ml-[62vw] md:w-[84vw]">
          <Car className="relative z-[1] block w-full" />
          <div className="-mt-[1.500%] h-[clamp(70px,11vw,150px)] overflow-hidden opacity-35" style={{ maskImage: "linear-gradient(#000, transparent 85%)" }}>
            <Car className="block w-full -scale-y-100 blur-[3px]" />
          </div>
        </div>
      </div>
    </div>
  );
}
