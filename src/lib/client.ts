"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export async function api<T = any>(url: string, method = "GET", data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method, headers: data === undefined ? undefined : { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) });
  } catch {
    throw new Error("Нет связи с сервером. Проверьте интернет и повторите");
  }
  const json = await res.json().catch(() => null);
  if (res.status === 401 && !url.startsWith("/api/auth")) location.href = "/login";
  if (!res.ok) throw new Error(json?.error ?? "Не получилось. Попробуйте ещё раз");
  return json;
}

/** Подписка на события сервера. Возвращает, живо ли соединение. */
export function useEvents(on: (e: any) => void) {
  const cb = useRef(on);
  useEffect(() => { cb.current = on; });
  const [online, setOnline] = useState(true);
  useEffect(() => {
    let es: EventSource;
    let retry: ReturnType<typeof setTimeout>;
    let wasDown = false;
    const open = () => {
      es = new EventSource("/api/events");
      es.onopen = () => {
        setOnline(true);
        // пока связи не было, события могли потеряться
        if (wasDown) cb.current({ type: "reconnected" });
        wasDown = false;
      };
      es.onmessage = (m) => cb.current(JSON.parse(m.data));
      es.onerror = () => {
        setOnline(false);
        wasDown = true;
        if (es.readyState === EventSource.CLOSED) retry = setTimeout(open, 3000);
      };
    };
    open();
    return () => { clearTimeout(retry); es.close(); };
  }, []);
  return online;
}

/** Загружает данные и обновляет их по событиям указанных типов */
export function useLive<T>(url: string, types: string[], onEvent?: (e: any) => void) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const n = ++seq.current;
    try {
      const d = await api<T>(url);
      if (n === seq.current) { setData(d); setError(""); }
    } catch (e: any) {
      if (n === seq.current) setError(e.message);
    }
  }, [url]);
  useEffect(() => { void reload(); }, [reload]);
  const online = useEvents((e) => {
    onEvent?.(e);
    if (e.type === "reconnected" || types.includes(e.type)) void reload();
  });
  return { data, error, reload, online };
}

/** Снимок с телефона весит 5–10 МБ: уменьшаем до 1600 px перед отправкой */
export async function uploadPhoto(file: File): Promise<string> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("Не удалось открыть фото. Подойдёт JPEG, PNG или WebP");
  }
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.84));
  if (!blob) throw new Error("Не удалось обработать фото. Сделайте ещё один снимок");
  const res = await fetch("/api/photos", { method: "POST", body: blob }).catch(() => { throw new Error("Фото не отправилось: нет связи. Повторите"); });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error);
  return json.url;
}
