import { redirect } from "next/navigation";
import { AdminNav } from "@/components/AdminNav";
import { getUser } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await getUser();
  if (!u) redirect("/login");
  if (u.role !== "ADMIN") redirect("/washer");
  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[208px_minmax(0,1fr)]">
      <AdminNav />
      <main className="min-w-0 px-5 pt-6 pb-28 md:px-10 md:pt-9 md:pb-12">{children}</main>
    </div>
  );
}
