import { requireCustomer, respond } from "@/lib/http";
import { claimBirthday } from "@/lib/store";

export const dynamic = "force-dynamic";

export function POST(req: Request) {
  return respond((store, now) => claimBirthday(store, requireCustomer(req, store).id, now), 201);
}
