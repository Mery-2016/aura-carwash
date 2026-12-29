"use client";
import { useState } from "react";
import { api, useLive } from "@/lib/client";
import { fmtWhen } from "@/lib/time";

type E = { id: string; channel: string; user_contact: string; question_text: string; answer_text: string | null; status: string; created_at: string };

export function Escalations() {
  const { data, error, reload } = useLive<E[]>("/api/admin/escalations", ["questions"]);
  const open = data?.filter((e) => e.status === "OPEN") ?? [];
  const closed = data?.filter((e) => e.status !== "OPEN") ?? [];
  return (
    <div className="max-w-[760px]">
      <h1 className="text-[30px] md:text-4xl">Вопросы</h1>
      <p className="mt-2 text-steel">Сюда помощник передаёт то, на что не знает ответа. Ваш ответ придёт клиенту в тот же чат.</p>
      {error && <p role="alert" className="mt-4 text-garnet-lit">{error}</p>}
      {data && !open.length && <p className="mt-8">Новых вопросов нет.</p>}
      <ul className="mt-6 space-y-4">{open.map((e) => <Question key={e.id} e={e} onDone={reload} />)}</ul>
      {closed.length > 0 && (
        <>
          <h2 className="mt-12 !text-2xl">Отвеченные</h2>
          <ul className="mt-3 divide-y divide-seam">
            {closed.map((e) => <li key={e.id} className="py-4"><p>{e.question_text}</p><p className="mt-1 text-steel">{e.answer_text ?? "Закрыт без ответа"}</p></li>)}
          </ul>
        </>
      )}
    </div>
  );
}

function Question({ e, onDone }: { e: E; onDone: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(answer: string) {
    setBusy(true); setError("");
    try { await api(`/api/admin/escalations/${e.id}`, "POST", { answer }); await onDone(); } catch (err: any) { setError(err.message); setBusy(false); }
  }
  return (
    <li className="rounded-[4px] bg-wall p-5">
      <p className="text-sm text-steel">{e.channel === "TELEGRAM" ? `Telegram, ${e.user_contact}` : "Чат на сайте"}, {fmtWhen(e.created_at)}</p>
      <p className="mt-2 text-lg break-words whitespace-pre-line">{e.question_text}</p>
      <form className="mt-4 grid gap-3" onSubmit={(ev) => { ev.preventDefault(); void send(text); }}>
        <textarea className="field" rows={2} required aria-label="Ответ клиенту" placeholder="Ответ клиенту" value={text} onChange={(ev) => setText(ev.target.value)} />
        {error && <p role="alert" className="text-garnet-lit">{error}</p>}
        <div className="flex flex-wrap gap-3"><button className="btn btn-lamp" disabled={busy}>Отправить ответ</button><button type="button" className="btn btn-line" disabled={busy} onClick={() => send("")}>Закрыть без ответа</button></div>
      </form>
    </li>
  );
}
