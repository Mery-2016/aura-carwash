"use client";
import { Check } from "lucide-react";
import { duration, sum } from "@/lib/format";
import type { Service } from "@/lib/types";

/** Карточка услуги — это чекбокс. Выбранная покрывается лаком от места касания, полоса внизу показывает время */
export function ServiceChip({ s, on, longest, wide, toggle }: { s: Service; on: boolean; longest: number; wide: boolean; toggle: () => void }) {
  const at = (e: React.PointerEvent<HTMLElement>, tilt: boolean) => {
    const el = e.currentTarget, r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--sx", x.toFixed(3));
    if (!tilt) { el.style.setProperty("--mx", `${x * 100}%`); el.style.setProperty("--my", `${y * 100}%`); return; }
    el.style.setProperty("--ry", `${((x - 0.5) * 7).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${((0.5 - y) * 7).toFixed(2)}deg`);
  };
  return (
    <li className={`flex ${wide ? "md:col-span-3" : "md:col-span-2"}`}>
      <label
        className="chip w-full" data-on={on || undefined}
        onPointerDown={(e) => at(e, false)}
        onPointerMove={(e) => e.pointerType === "mouse" && at(e, true)}
        onPointerLeave={(e) => { e.currentTarget.style.setProperty("--rx", "0deg"); e.currentTarget.style.setProperty("--ry", "0deg"); }}
      >
        <input type="checkbox" checked={on} onChange={toggle} />
        <span className="flex items-start justify-between gap-4">
          <span className="font-display text-[22px] leading-[1.15] font-medium tracking-[-0.02em] md:text-[26px]">{s.name}</span>
          <span className={`grid size-7 shrink-0 place-items-center rounded-[4px] border ${on ? "border-white bg-white text-garnet" : "border-[#8b989e]"}`} aria-hidden>{on && <Check size={18} strokeWidth={2.5} />}</span>
        </span>
        <span className={`mt-2 max-w-[44ch] text-[15px] leading-snug ${on ? "text-white/85" : "text-ash"}`}>{s.description}</span>
        <span className="mt-auto flex flex-wrap items-end justify-between gap-x-4 pt-8">
          <span className="num text-[28px] leading-none tracking-[-0.03em] whitespace-nowrap md:text-[34px]">{sum(s.price)}</span>
          <span className={`text-[15px] whitespace-nowrap ${on ? "text-white/85" : "text-ash"}`}>{duration(s.duration_minutes)}</span>
        </span>
        <span className={`mt-4 block h-[3px] ${on ? "bg-white/25" : "bg-[#d5dee1]"}`} aria-hidden><span className={`block h-full ${on ? "bg-white" : "bg-ink"}`} style={{ width: `${(s.duration_minutes / longest) * 100}%` }} /></span>
      </label>
    </li>
  );
}
