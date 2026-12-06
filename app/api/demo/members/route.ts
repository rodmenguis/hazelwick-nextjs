import { respond } from "@/lib/http";
import { brief } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET() {
  return respond((store) => store.members.filter((m) => !m.deletedAt).map(brief));
}
