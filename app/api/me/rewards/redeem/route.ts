import { requireCustomer, respond } from "@/lib/http";
import { redeemReward } from "@/lib/store";

export const dynamic = "force-dynamic";

export function POST(req: Request) {
  return respond((store, now) => redeemReward(store, requireCustomer(req, store).id, now), 201);
}
