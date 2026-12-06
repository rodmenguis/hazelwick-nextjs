import { requireCustomer, respond } from "@/lib/http";
import { memberCodes } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return respond((store) => memberCodes(store, requireCustomer(req, store).id));
}
