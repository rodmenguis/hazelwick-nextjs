import { respond } from "@/lib/http";
import { listActiveSpecials } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET() {
  return respond((store, now) => listActiveSpecials(store, now));
}
