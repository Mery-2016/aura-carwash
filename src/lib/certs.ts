import tls from "node:tls";

/**
 * Антивирусы (например, Avast) проверяют HTTPS и подставляют свой сертификат. Браузер доверяет ему
 * через хранилище системы, а Node.js по умолчанию нет, и запросы к Telegram и ИИ падают.
 * Добавляем системные сертификаты к встроенным. Сама проверка остаётся включённой.
 */
export function trustSystemCertificates() {
  if (!tls.setDefaultCACertificates) return; // Node.js старше 22.19
  try {
    tls.setDefaultCACertificates([...new Set([...tls.getCACertificates("default"), ...tls.getCACertificates("system")])]);
  } catch (e: any) {
    console.error("Системные сертификаты не прочитаны:", e.message);
  }
}
