"use client";
import { Plus } from "lucide-react";
import { useState } from "react";
import { api, useLive } from "@/lib/client";
import { plural, sum } from "@/lib/format";
import { localDate } from "@/lib/time";
import type { Washer } from "@/lib/types";
import { Sheet } from "../ui";

export function Washers() {
  const [month, setMonth] = useState(localDate().slice(0, 7));
  const { data, error, reload } = useLive<Washer[]>(`/api/admin/washers?month=${month}`, ["orders"]);
  const [edit, setEdit] = useState<Washer | "new" | null>(null);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[30px] md:text-4xl">Мойщики</h1>
        <button className="btn btn-lamp" onClick={() => setEdit("new")}><Plus size={20} />Добавить мойщика</button>
      </div>
      <label className="mt-6 block w-56"><span className="label">Заработок за месяц</span><input type="month" className="field" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
      {error && <p role="alert" className="mt-4 text-garnet-lit">{error}</p>}
      {data && !data.length && <p className="mt-8">Мойщиков пока нет. Добавьте первого, и он сможет войти со своего телефона.</p>}
      <ul className="mt-6 border-t border-seam">
        {data?.map((w) => (
          <li key={w.id} className={`grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 border-b border-seam py-4 md:grid-cols-[1.4fr_1fr_1fr_auto] ${w.is_active ? "" : "text-steel"}`}>
            <p className="text-lg">{w.full_name}<span className="block text-sm text-steel">{w.login}{!w.is_active && ", отключён"}</span></p>
            <p className="max-md:order-3">{w.salary_type === "PERCENT" ? `${w.salary_value}% с машины` : `${sum(w.salary_value)} за машину`}</p>
            <p className="text-right md:text-left"><span className="num text-xl">{sum(w.earned)}</span><span className="block text-sm text-steel">{w.cars} {plural(w.cars, "машина", "машины", "машин")}</span></p>
            <button className="btn btn-line max-md:order-4" onClick={() => setEdit(w)}>Изменить</button>
          </li>
        ))}
      </ul>
      {!!data?.length && <p className="mt-5 flex flex-wrap justify-between gap-2"><span>К выплате всего</span><span className="num text-xl">{sum(data.reduce((n, w) => n + w.earned, 0))}</span></p>}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit === "new" ? "Новый мойщик" : edit?.full_name ?? ""}>
        {edit && <WasherForm washer={edit === "new" ? null : edit} onSaved={() => { setEdit(null); void reload(); }} />}
      </Sheet>
    </>
  );
}

function WasherForm({ washer, onSaved }: { washer: Washer | null; onSaved: () => void }) {
  const [type, setType] = useState(washer?.salary_type ?? "PERCENT");
  const [value, setValue] = useState(String(washer?.salary_value ?? 30));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(body: object) {
    setBusy(true); setError("");
    try {
      await api(washer ? `/api/admin/washers/${washer.id}` : "/api/admin/washers", washer ? "PATCH" : "POST", body);
      onSaved();
    } catch (e: any) { setError(e.message); setBusy(false); }
  }
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save({ ...Object.fromEntries(new FormData(e.currentTarget)), salary_type: type, salary_value: value }); }}>
      <label><span className="label">Имя и фамилия</span><input name="full_name" className="field" required defaultValue={washer?.full_name} /></label>
      {!washer && <label><span className="label">Логин или телефон для входа</span><input name="login" className="field" required autoCapitalize="none" autoComplete="off" /></label>}
      <label><span className="label">{washer ? "Новый пароль, если нужно сменить" : "Пароль, от 8 символов"}</span><input name="password" type="password" className="field" minLength={8} required={!washer} autoComplete="new-password" /></label>
      <fieldset>
        <legend className="label">Как платить</legend>
        <div className="grid grid-cols-2 gap-2">
          {([["PERCENT", "Процент с машины"], ["FIXED", "Сумма за машину"]] as const).map(([k, l]) => <button type="button" key={k} aria-pressed={type === k} onClick={() => { if (type !== k) { setType(k); setValue(k === "PERCENT" ? "30" : "40000"); } }} className={`min-h-12 rounded-[4px] border px-2 ${type === k ? "border-garnet bg-garnet" : "border-[#4a5459]"}`}>{l}</button>)}
        </div>
      </fieldset>
      <label><span className="label">{type === "PERCENT" ? "Процент" : "Сумма, сум"}</span><input className="field num" inputMode="numeric" required value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))} /></label>
      {washer && <p className="text-sm text-steel">Новая ставка действует для следующих машин. Закрытые заказы не пересчитываются.</p>}
      {error && <p role="alert" className="text-garnet-lit">{error}</p>}
      <button className="btn btn-lamp" disabled={busy}>{washer ? "Сохранить" : "Добавить мойщика"}</button>
      {washer && <button type="button" className="btn btn-line" disabled={busy} onClick={() => save({ is_active: !washer.is_active })}>{washer.is_active ? "Отключить доступ" : "Вернуть доступ"}</button>}
    </form>
  );
}
