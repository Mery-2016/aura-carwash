"use client";
import { ExternalLink, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { api, useLive } from "@/lib/client";
import { duration, sum } from "@/lib/format";
import { PhotoInput, Sheet } from "../ui";

type Field = { key: string; label: string; kind?: "area" | "number" | "photo"; optional?: boolean };
type Tab = { key: string; title: string; add: string; empty: string; fields: Field[]; line: (r: any) => [string, string] };

const TABS: Tab[] = [
  { key: "services", title: "Услуги и цены", add: "Добавить услугу", empty: "Услуг нет, поэтому запись на сайте закрыта.", line: (r) => [r.name, `${sum(r.price)}, ${duration(r.duration_minutes)}`],
    fields: [{ key: "name", label: "Название" }, { key: "description", label: "Описание", kind: "area", optional: true }, { key: "price", label: "Цена, сум", kind: "number" }, { key: "duration_minutes", label: "Длительность, минут", kind: "number" }] },
  { key: "promotions", title: "Акции", add: "Добавить акцию", empty: "Акций нет. Пока список пуст, раздел на сайте скрыт.", line: (r) => [r.title, r.description],
    fields: [{ key: "title", label: "Заголовок" }, { key: "description", label: "Условия", kind: "area", optional: true }, { key: "image_url", label: "Фото", kind: "photo" }] },
  { key: "gallery", title: "До и после", add: "Добавить работу", empty: "Работ нет. Пока список пуст, раздел на сайте скрыт.", line: (r) => [r.title, r.before_url && r.after_url ? "Свои фото" : "Без фото показываем рисунок машины"],
    fields: [{ key: "title", label: "Подпись" }, { key: "before_url", label: "Фото до", kind: "photo" }, { key: "after_url", label: "Фото после", kind: "photo" }] },
  { key: "reviews", title: "Отзывы", add: "Добавить отзыв", empty: "Отзывов нет. Пока список пуст, раздел на сайте скрыт.", line: (r) => [r.author, r.text],
    fields: [{ key: "author", label: "Имя клиента" }, { key: "car", label: "Машина", optional: true }, { key: "text", label: "Отзыв", kind: "area" }] },
];

const TEXTS: Field[] = [
  { key: "hero_title", label: "Заголовок первого экрана" },
  { key: "hero_subtitle", label: "Текст под заголовком", kind: "area", optional: true },
  { key: "hero_image", label: "Фото первого экрана", kind: "photo" },
  { key: "address", label: "Адрес" },
  { key: "landmark", label: "Ориентир", optional: true },
  { key: "phone", label: "Телефон" },
  { key: "yandex_url", label: "Ссылка на Яндекс Карты", optional: true },
  { key: "gis_url", label: "Ссылка на 2ГИС", optional: true },
  { key: "telegram_url", label: "Ссылка на Telegram-бота", optional: true },
];

export function Content() {
  const [tab, setTab] = useState("services");
  const t = TABS.find((x) => x.key === tab);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 max-md:pr-12">
        <h1 className="text-[30px] md:text-4xl">Сайт</h1>
        <a href="/" target="_blank" className="link flex min-h-12 items-center gap-2">Открыть сайт<ExternalLink size={18} strokeWidth={1.75} /></a>
      </div>
      <div className="-mx-5 mt-4 flex gap-6 overflow-x-auto border-b border-seam px-5 [scrollbar-width:none] md:mx-0 md:px-0" role="group" aria-label="Раздел сайта">
        {[...TABS, { key: "texts", title: "Тексты и контакты" }].map((x) => <button key={x.key} aria-pressed={tab === x.key} onClick={() => setTab(x.key)} className={`min-h-12 shrink-0 border-b-2 ${tab === x.key ? "border-lamp" : "border-transparent text-steel hover:text-lamp"}`}>{x.title}</button>)}
      </div>
      {t ? <List key={t.key} tab={t} /> : <Texts />}
    </>
  );
}

function List({ tab }: { tab: Tab }) {
  const { data, error, reload } = useLive<any[]>(`/api/admin/${tab.key}`, ["content"]);
  const [edit, setEdit] = useState<any>(null);
  return (
    <div className="mt-6">
      <button className="btn btn-lamp" onClick={() => setEdit({ is_active: true, sort_order: (data?.at(-1)?.sort_order ?? 0) + 1 })}><Plus size={20} />{tab.add}</button>
      {error && <p role="alert" className="mt-4 text-garnet-lit">{error}</p>}
      {data && !data.length && <p className="mt-8">{tab.empty}</p>}
      <ul className="mt-6 border-t border-seam">
        {data?.map((r) => {
          const [a, b] = tab.line(r);
          return (
            <li key={r.id} className="flex items-center justify-between gap-4 border-b border-seam py-4">
              <p className={`min-w-0 text-lg ${r.is_active ? "" : "text-steel"}`}>{a}{!r.is_active && " (скрыто)"}<span className="block truncate text-sm text-steel">{b}</span></p>
              <button className="btn btn-line shrink-0" onClick={() => setEdit(r)}>Изменить</button>
            </li>
          );
        })}
      </ul>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Изменить" : tab.add}>
        {edit && <RowForm tab={tab} row={edit} onSaved={() => { setEdit(null); void reload(); }} />}
      </Sheet>
    </div>
  );
}

function Fields({ fields, value, set }: { fields: Field[]; value: any; set: (k: string, v: string) => void }) {
  return fields.map((f) =>
    f.kind === "photo" ? (
      <div key={f.key}><span className="label">{f.label}</span><PhotoInput label="Выбрать фото" value={value[f.key] ?? ""} onChange={(u) => set(f.key, u)} /></div>
    ) : (
      <label key={f.key}><span className="label">{f.label}{f.optional && ", можно не заполнять"}</span>
        {f.kind === "area" ? <textarea className="field" rows={3} required={!f.optional} value={value[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} /> : <input className={`field ${f.kind === "number" ? "num" : ""}`} inputMode={f.kind === "number" ? "numeric" : undefined} required={!f.optional} value={value[f.key] ?? ""} onChange={(e) => set(f.key, f.kind === "number" ? e.target.value.replace(/\D/g, "") : e.target.value)} />}
      </label>
    ),
  );
}

function RowForm({ tab, row, onSaved }: { tab: Tab; row: any; onSaved: () => void }) {
  const [v, setV] = useState(row);
  const [error, setError] = useState("");
  const [sure, setSure] = useState(false);
  const url = `/api/admin/${tab.key}${row.id ? `/${row.id}` : ""}`;
  async function run(method: string, body?: object) {
    setError("");
    try { await api(url, method, body); onSaved(); } catch (e: any) { setError(e.message); }
  }
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(row.id ? "PUT" : "POST", v); }}>
      <Fields fields={tab.fields} value={v} set={(k, x) => setV((p: any) => ({ ...p, [k]: x }))} />
      <label><span className="label">Порядок в списке</span><input className="field num" inputMode="numeric" value={v.sort_order} onChange={(e) => setV({ ...v, sort_order: e.target.value.replace(/\D/g, "") })} /></label>
      <label className="flex min-h-12 items-center gap-3"><input type="checkbox" className="size-6 accent-garnet" checked={v.is_active} onChange={(e) => setV({ ...v, is_active: e.target.checked })} />Показывать на сайте</label>
      {error && <p role="alert" className="text-garnet-lit">{error}</p>}
      <button className="btn btn-lamp">Сохранить</button>
      {row.id && (sure ? <div className="grid grid-cols-2 gap-3"><button type="button" className="btn btn-line" onClick={() => setSure(false)}>Оставить</button><button type="button" className="btn btn-line !border-garnet-lit" onClick={() => run("DELETE")}>Да, удалить</button></div> : <button type="button" className="btn btn-line" onClick={() => setSure(true)}>Удалить</button>)}
    </form>
  );
}

function Texts() {
  const [v, setV] = useState<Record<string, string> | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { api("/api/content").then((s) => setV(s.content)).catch((e) => setNote({ ok: false, text: e.message })); }, []);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    try { await api("/api/admin/content", "PUT", v); setNote({ ok: true, text: "Сохранено. На сайте уже новые тексты." }); } catch (err: any) { setNote({ ok: false, text: err.message }); }
  }
  return (
    <form onSubmit={save} className="mt-6 grid max-w-[640px] gap-5">
      {v && <><Fields fields={TEXTS} value={v} set={(k, x) => { setV({ ...v, [k]: x }); setNote(null); }} /><button className="btn btn-lamp justify-self-start">Сохранить</button></>}
      {note && <p role={note.ok ? "status" : "alert"} className={note.ok ? "" : "text-garnet-lit"}>{note.text}</p>}
    </form>
  );
}
