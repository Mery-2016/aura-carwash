import net from "node:net";

/**
 * Node.js даёт на соединение с одним адресом 250 мс. Если первый пакет потерялся, система повторяет его
 * через 1 и 3 секунды, но Node к этому времени уже сдался: ETIMEDOUT по IPv4 и ENETUNREACH по IPv6,
 * которого на Railway нет. 4 секунды хватает на оба повтора.
 */
export function allowSlowConnections() {
  net.setDefaultAutoSelectFamilyAttemptTimeout(4_000);
}
