import { requireStaff, respond } from "@/lib/http";
import { tillLookup } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code") ?? "";
  return respond((store) => {
    requireStaff(req, store);
    return tillLookup(store, code);
  });
}
