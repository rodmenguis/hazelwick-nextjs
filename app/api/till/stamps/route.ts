import { AppError } from "@/lib/errors";
import { tryJson, requireStaff, respond } from "@/lib/http";
import { creditStamps } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await tryJson(req);
  return respond((store, now) => {
    const s = requireStaff(req, store);
    if (body instanceof AppError) throw body;
    return creditStamps(store, s.id, body.memberCode, body.qty ?? 1, body.confirmCode, now);
  }, 201);
}
