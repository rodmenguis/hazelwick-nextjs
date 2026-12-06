import { respond } from "@/lib/http";

export const dynamic = "force-dynamic";

export function GET() {
  return respond((store) => store.settings);
}
