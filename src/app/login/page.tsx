import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getUser } from "@/lib/auth";

export default async function Page() {
  const u = await getUser();
  if (u) redirect(u.role === "ADMIN" ? "/admin" : "/washer");
  return <LoginForm />;
}
