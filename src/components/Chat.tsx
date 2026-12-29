"use client";
import { ArrowUp, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";

type Msg = { id: number; role: string; content: string };

function sessionId() {
  let id = localStorage.getItem("aura_chat");
  if (!id) {
    // randomUUID недоступен по http в локальной сети
    const h = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    id = h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
    localStorage.setItem("aura_chat", id);
  }
  return id;
}

export function Chat({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(() => api<Msg[]>(`/api/ai/chat?session=${sessionId()}`).then(setItems).catch(() => {}), []);
  useEffect(() => {
    void load();
    input.current?.focus();
    // ответ владельца из админки приходит в этот же чат
    const t = setInterval(() => !document.hidden && load(), 15_000);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    return () => { clearInterval(t); removeEventListener("keydown", esc); };
  }, [load, onClose]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [items.length, busy]);

  async function send(message: string) {
    if (!message.trim() || busy) return;
    setText(""); setError(""); setBusy(true);
    setItems((p) => [...p, { id: -Date.now(), role: "user", content: message }]);
    try {
      await api("/api/ai/chat", "POST", { session: sessionId(), message });
      await load();
    } catch (e: any) {
      setError(e.message);
      setText(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section role="dialog" aria-label="Чат с помощником" className="fixed inset-x-0 bottom-0 z-30 flex h-[min(640px,85dvh)] flex-col rounded-t-xl border border-seam bg-wall transition-transform duration-300 ease-(--ease-move) starting:translate-y-full md:inset-x-auto md:right-5 md:w-[400px]">
      <header className="flex items-center justify-between border-b border-seam py-1 pr-1 pl-5">
        <div className="leading-tight"><p className="font-medium">Помощник AURA</p><p className="text-sm text-steel">Отвечает ИИ, сложное передаёт владельцу</p></div>
        <button onClick={onClose} className="grid size-12 place-items-center" aria-label="Закрыть чат"><X strokeWidth={1.75} /></button>
      </header>
      <div ref={list} className="flex-1 space-y-3 overflow-y-auto p-5" aria-live="polite">
        {items.length === 0 && (
          <div>
            <p>Подскажу цены и адрес, найду свободное время и запишу вас.</p>
            <div className="mt-4 grid gap-2">
              {["Хочу помыть машину завтра вечером", "Сколько стоит химчистка?", "Как вас найти?"].map((t) => <button key={t} onClick={() => send(t)} className="btn btn-line justify-start text-left font-normal">{t}</button>)}
            </div>
          </div>
        )}
        {items.map((m) => (
          <div key={m.id} className={m.role === "user" ? "ml-10 w-fit justify-self-end rounded-[4px] bg-seam px-4 py-2.5 [margin-inline-start:auto]" : "mr-6"}>
            {m.role === "owner" && <p className="text-sm text-steel">Администратор</p>}
            <p className="break-words whitespace-pre-line">{m.content}</p>
          </div>
        ))}
        {busy && <p className="text-steel">Смотрю…</p>}
        {error && <p role="alert" className="text-garnet-lit">{error}</p>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="flex gap-2 border-t border-seam p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <input ref={input} className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Ваш вопрос" aria-label="Сообщение" />
        <button className="btn btn-lamp w-12 shrink-0 !px-0" disabled={busy || !text.trim()} aria-label="Отправить"><ArrowUp size={20} /></button>
      </form>
    </section>
  );
}
