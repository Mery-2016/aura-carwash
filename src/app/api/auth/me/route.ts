import { getUser } from "@/lib/auth";
import { ApiError, route } from "@/lib/http";
export const GET = route(async () => {
  const u = await getUser();
  if (!u) throw new ApiError(401, "Войдите в систему");
  return u;
});
