import { Landing } from "@/components/Landing";
import { nextFreeSlot } from "@/lib/orders";
import { getSite } from "@/lib/site";
import { fmtWhen } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [site, next] = await Promise.all([getSite(), nextFreeSlot()]);
  return <Landing site={site} next={next && fmtWhen(next)} />;
}
