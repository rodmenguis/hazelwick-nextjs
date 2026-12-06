import { requireStaff, respond } from "@/lib/http";
import { ownerNumbers } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return respond((store, now) => {
    requireStaff(req, store, true);
    return ownerNumbers(store, now);
  });
}
