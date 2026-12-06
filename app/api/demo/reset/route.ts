import { respond } from "@/lib/http";
import { resetStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export function POST() {
  return respond(() => {
    resetStore();
    return { ok: true };
  });
}
