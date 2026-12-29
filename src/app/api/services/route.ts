import { route } from "@/lib/http";
import { getSite } from "@/lib/site";
export const dynamic = "force-dynamic";
export const GET = route(async () => (await getSite()).services);
