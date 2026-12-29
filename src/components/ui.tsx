"use client";
import { Camera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { uploadPhoto } from "@/lib/client";

export async function logout() {
  await fetch("/api/auth/logout", { method: "POST" });
  location.href = "/login";
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={title}>
      <div className="px-5 pt-5 pb-8 md:px-8 md:pt-8">
        <div className="flex items-start justify-between gap-4">
          <h2 className="!text-[26px]">{title}</h2>
          <button type="button" onClick={onClose} className="-mt-2 -mr-3 grid size-12 shrink-0 place-items-center" aria-label="Закрыть"><X strokeWidth={1.75} /></button>
        </div>
        <div className="mt-6">{open && children}</div>
      </div>
    </dialog>
  );
}

export function PhotoInput({ value, onChange, label, camera = false }: { value: string; onChange: (url: string) => void; label: string; camera?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true); setError("");
    try { onChange(await uploadPhoto(f)); } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <div>
      {value && <img src={value} alt={label} className="mb-3 aspect-[16/10] w-full rounded-[4px] object-cover" />}
      <div className="flex gap-3">
        <label className={`btn btn-line flex-1 has-focus-visible:outline-2 has-focus-visible:outline-lamp ${camera ? "min-h-16 text-lg" : ""}`}>
          <Camera size={22} strokeWidth={1.75} />
          {busy ? "Загружаем фото" : value ? "Заменить фото" : label}
          <input type="file" accept="image/*" capture={camera ? "environment" : undefined} className="sr-only" onChange={pick} disabled={busy} />
        </label>
        {value && !camera && <button type="button" className="btn btn-line" onClick={() => onChange("")}>Убрать</button>}
      </div>
      {error && <p role="alert" className="mt-2 text-garnet-lit">{error}</p>}
    </div>
  );
}

export function useClock(serverNow?: string | Date) {
  const [now, setNow] = useState(() => Date.now());
  const skew = useRef(0);
  useEffect(() => { if (serverNow) { skew.current = new Date(serverNow).getTime() - Date.now(); setNow(Date.now() + skew.current); } }, [serverNow]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + skew.current), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function Timer({ from, now }: { from: string; now: number }) {
  const s = Math.max(0, Math.floor((now - new Date(from).getTime()) / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  // у Geologica цифры разной ширины, поэтому каждая стоит в своей ячейке
  return (
    <span role="timer" className="num inline-flex" aria-label={`${Math.floor(s / 3600)} ч ${Math.floor((s % 3600) / 60)} мин`}>
      {`${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`.split("").map((ch, i) => <span key={i} aria-hidden className={ch === ":" ? "w-[0.32em] text-center" : "w-[0.66em] text-center"}>{ch}</span>)}
    </span>
  );
}
