"use client";
import { CarFront, ClipboardList, LogOut, MessageCircleQuestion, PanelsTopLeft, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLive } from "@/lib/client";
import { logout } from "./ui";

const LINKS = [
  ["/admin", "Мойка", CarFront],
  ["/admin/orders", "Заказы", ClipboardList],
  ["/admin/washers", "Мойщики", Users],
  ["/admin/content", "Сайт", PanelsTopLeft],
  ["/admin/escalations", "Вопросы", MessageCircleQuestion],
] as const;

export function AdminNav() {
  const path = usePathname();
  const { data } = useLive<{ status: string }[]>("/api/admin/escalations", ["questions"]);
  const open = data?.filter((e) => e.status === "OPEN").length ?? 0;
  return (
    <>
    <button onClick={logout} aria-label="Выйти" className="absolute top-4 right-3 z-10 grid size-12 place-items-center text-steel md:hidden"><LogOut size={20} strokeWidth={1.75} /></button>
    <nav aria-label="Админка" className="fixed inset-x-0 bottom-0 z-20 border-t border-seam bg-wall pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-dvh md:border-t-0 md:border-r md:px-3 md:py-8">
      <a href="/" className="mb-8 hidden px-3 font-display text-lg font-medium md:block">AURA</a>
      <ul className="grid grid-cols-5 md:grid-cols-1 md:gap-1">
        {LINKS.map(([href, label, Icon]) => {
          const on = path === href;
          return (
            <li key={href}>
              <Link href={href} aria-current={on ? "page" : undefined} className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-[4px] md:px-3 md:text-[15px] ${on ? "text-lamp md:bg-seam" : "text-steel hover:text-lamp"}`}>
                <Icon size={20} strokeWidth={1.75} />{label}
                {href.endsWith("escalations") && open > 0 && <span className="num absolute top-2 left-[calc(50%+10px)] rounded-[4px] bg-amber px-1.5 text-xs text-bay md:static md:ml-auto" aria-label={`${open} без ответа`}>{open}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <button onClick={logout} className="absolute bottom-8 hidden min-h-11 items-center gap-3 px-3 text-[15px] text-steel hover:text-lamp md:flex"><LogOut size={20} strokeWidth={1.75} />Выйти</button>
    </nav>
    </>
  );
}
