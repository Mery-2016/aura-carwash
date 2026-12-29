"use client";
import { useState } from "react";
import { api } from "@/lib/client";

export function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const u = await api("/api/auth/login", "POST", Object.fromEntries(new FormData(e.currentTarget)));
      location.href = u.role === "ADMIN" ? "/admin" : "/washer";
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[400px] flex-col justify-center px-5 py-10">
      <div className="tube strike" style={{ "--h": "4px" } as React.CSSProperties} />
      <h1 className="mt-8 text-[34px] leading-tight">Вход для сотрудников</h1>
      <form method="post" onSubmit={submit} className="mt-8 grid gap-4">
        <label><span className="label">Логин или телефон</span><input name="login" className="field" required autoComplete="username" autoCapitalize="none" /></label>
        <label><span className="label">Пароль</span><input name="password" type="password" className="field" required autoComplete="current-password" /></label>
        {error && <p role="alert" className="text-garnet-lit">{error}</p>}
        <button className="btn btn-lamp mt-2" disabled={busy}>{busy ? "Входим" : "Войти"}</button>
      </form>
      <a href="/" className="link mt-8 text-sm text-steel">На сайт</a>
    </main>
  );
}
