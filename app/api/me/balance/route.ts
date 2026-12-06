import { requireCustomer, respond } from "@/lib/http";
import { getBalance } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return respond((store) => getBalance(store, requireCustomer(req, store).id));
}
