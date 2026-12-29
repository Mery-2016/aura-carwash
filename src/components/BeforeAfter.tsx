"use client";
import { MoveHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Site } from "@/lib/site";

/** Без загруженных фото показываем кадры нашей 3D-сцены: та же машина до и после */
const shot = (url: string, own: string) => url || own;

export function BeforeAfter({ items }: { items: Site["gallery"] }) {
  const [i, setI] = useState(0);
  const [x, setX] = useState(62);
  const box = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const it = items[Math.min(i, items.length - 1)];

  // при первом появлении граница сама проходит по машине, показывая, что её можно двигать
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const run = (t: number) => {
        const k = Math.min((t - t0) / 1900, 1);
        if (touched.current) return;
        setX(62 + Math.sin(k * Math.PI * 2) * 26 * (1 - k * 0.35) - k * 14);
        if (k < 1) raf = requestAnimationFrame(run);
      };
      raf = requestAnimationFrame(run);
    }, { threshold: 0.55 });
    io.observe(box.current!);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section id="work" aria-labelledby="work-title" className="scroll-mt-24">
      <div className="wrap flex flex-wrap items-end justify-between gap-4">
        <h2 id="work-title" className="display">До и после</h2>
        <p className="text-ash">{it.title}</p>
      </div>
      <div ref={box} className="relative mt-8 aspect-[4/5] w-full overflow-hidden bg-bay has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-lamp md:mt-12 md:aspect-[21/9]">
        <img src={shot(it.after_url, "/3d/after.webp")} alt={`После: ${it.title}`} loading="lazy" className="absolute inset-0 size-full object-cover" />
        <img src={shot(it.before_url, "/3d/before.webp")} alt={`До: ${it.title}`} loading="lazy" className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }} />
        <span className="absolute top-5 left-5 font-display text-2xl font-medium text-white transition-opacity md:top-8 md:left-10 md:text-4xl" style={{ opacity: x > 16 ? 1 : 0 }}>До</span>
        <span className="absolute top-5 right-5 font-display text-2xl font-medium text-white transition-opacity md:top-8 md:right-10 md:text-4xl" style={{ opacity: x < 80 ? 1 : 0 }}>После</span>
        <div className="pointer-events-none absolute inset-y-0 w-[3px] -translate-x-1/2 bg-white shadow-[0_0_24px_4px_rgb(200_230_240/.55),0_0_90px_16px_rgb(200_230_240/.25)]" style={{ left: `${x}%` }}>
          <span className="absolute top-1/2 left-1/2 grid size-14 -translate-1/2 place-items-center rounded-full bg-white text-ink"><MoveHorizontal size={24} strokeWidth={1.75} /></span>
        </div>
        <input type="range" min={0} max={100} step={0.5} value={x} onPointerDown={() => (touched.current = true)} onChange={(e) => { touched.current = true; setX(+e.target.value); }} aria-label="Сравнить до и после мойки" className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0" />
      </div>
      {items.length > 1 && (
        <div className="wrap mt-5 flex flex-wrap gap-2">
          {items.map((g, n) => <button key={g.id} onClick={() => setI(n)} aria-pressed={n === i} className={`min-h-12 rounded-[4px] border px-4 text-left ${n === i ? "border-ink bg-ink text-white" : "border-[#a9b5ba] hover:border-ink"}`}>{g.title}</button>)}
        </div>
      )}
    </section>
  );
}
