import { AppError } from "@/lib/errors";
import { tryJson, requireStaff, respond } from "@/lib/http";
import { undoStamp } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await tryJson(req);
  return respond((store, now) => {
    const s = requireStaff(req, store);
    if (body instanceof AppError) throw body;
    return undoStamp(store, s.id, body.memberCode, body.confirmCode, now);
  });
}
