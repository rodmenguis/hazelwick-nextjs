import { AppError } from "@/lib/errors";
import { publicMember, respond, signToken, tryJson } from "@/lib/http";
import { findStaff } from "@/lib/store";
import type { SessionInfo } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await tryJson(req);
  return respond((store): SessionInfo => {
    if (body instanceof AppError) throw body;
    const role = body.role;
    if (role === "customer") {
      if (typeof body.memberId !== "string") throw new AppError("INVALID_INPUT", "A customer session needs a memberId.");
      const m = store.members.find((x) => x.id === body.memberId && !x.deletedAt);
      if (!m) throw new AppError("NOT_FOUND", "We could not find that member.");
      return { token: signToken("customer", m.id), role: "customer", member: publicMember(m) };
    }
    if (role === "staff" || role === "owner") {
      const staffId = typeof body.staffId === "string" ? body.staffId : role === "owner" ? "stf_001" : "stf_002";
      const s = findStaff(store, staffId);
      if (!s || !s.active || s.revokedAt || s.role !== role) throw new AppError("FORBIDDEN");
      return { token: signToken(role, s.id), role, staff: { id: s.id, fullName: s.fullName, role: s.role } };
    }
    throw new AppError("INVALID_INPUT", "Role must be customer, staff or owner.");
  });
}
