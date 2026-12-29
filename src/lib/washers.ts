import { ApiError, int } from "./http";
export function salary(b: Record<string, any>) {
  if (b.salary_type !== "PERCENT" && b.salary_type !== "FIXED") throw new ApiError(400, "Выберите тип оплаты");
  return { type: b.salary_type as string, value: int(b.salary_value, "Ставка", 0, b.salary_type === "PERCENT" ? 100 : 10_000_000) };
}
