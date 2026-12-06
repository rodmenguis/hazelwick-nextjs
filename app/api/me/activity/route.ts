import { requireCustomer, respond } from "@/lib/http";
import { memberActivity } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const raw = Number(new URL(req.url).searchParams.get("limit") ?? 5);
  const limit = Number.isFinite(raw) ? Math.min(100, Math.max(1, Math.floor(raw))) : 5;
  return respond((store) => memberActivity(store, requireCustomer(req, store).id, limit));
}
