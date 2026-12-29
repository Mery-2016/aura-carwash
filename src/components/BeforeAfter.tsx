"use client";
import { MoveHorizontal } from "lucide-react";
import { useState } from "react";
import type { Site } from "@/lib/site";
import { Car } from "./Car";

function Side({ url, dirty, alt }: { url: string; dirty?: boolean; alt: string }) {
  if (url) return <img src={url} alt={alt} className="absolute inset-0 size-full object-cover" />;
  return (
    <div className="absolute inset-0 grid place-items-center overflow-hidden" style={{ background: dirty ? "linear-gradient(#22211f 62%, #191816 62%)" : "linear-gradient(#262e32 62%, #1b2124 62%)" }}>
      {!dirty && <div className="tube absolute top-[12%] left-[12%] w-[76%]" />}
      <Car dirty={dirty} title={alt} className="w-[92%] translate-y-[8%]" />
    </div>
  );
}

export function BeforeAfter({ items }: { items: Site["gallery"] }) {
  const [i, setI] = useState(0);
  const [x, setX] = useState(52);
  const it = items[Math.min(i, items.length - 1)];
  return (
    <section id="work" aria-labelledby="work-title">
      <div className="wrap"><h2 id="work-title">До и после</h2></div>
      <div className="relative mt-10 aspect-[4/3] w-full overflow-hidden has-focus-visible:outline-2 has-focus-visible:outline-lamp md:aspect-[21/9]">
        <Side url={it.after_url} alt={`После: ${it.title}`} />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }}><Side url={it.before_url} dirty alt={`До: ${it.title}`} /></div>
        <span className="absolute bottom-4 left-5 bg-bay px-2 text-sm">До</span>
        <span className="absolute right-5 bottom-4 bg-bay px-2 text-sm">После</span>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-lamp" style={{ left: `${x}%` }}>
          <span className="absolute top-1/2 left-1/2 grid size-12 -translate-1/2 place-items-center rounded-full bg-lamp text-bay"><MoveHorizontal size={22} strokeWidth={1.75} /></span>
        </div>
        <input type="range" min={0} max={100} step={0.5} value={x} onChange={(e) => setX(+e.target.value)} aria-label="Сравнить до и после мойки" className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0" />
      </div>
      <div className="wrap mt-4 flex flex-wrap items-center justify-between gap-4">
        <p className="text-steel">{it.title}</p>
        {items.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {items.map((g, n) => <button key={g.id} onClick={() => setI(n)} aria-pressed={n === i} className={`btn btn-line min-w-12 px-3 ${n === i ? "!border-lamp" : ""}`} aria-label={`Работа: ${g.title}`}>{n + 1}</button>)}
          </div>
        )}
      </div>
    </section>
  );
}
