import { redirect } from "next/navigation";
import { WasherApp } from "@/components/WasherApp";
import { getUser } from "@/lib/auth";

export default async function Page() {
  const u = await getUser();
  if (!u) redirect("/login");
  if (u.role !== "WASHER") redirect("/admin");
  return <WasherApp />;
}
