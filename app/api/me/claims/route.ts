import { requireCustomer, respond } from "@/lib/http";
import { canClaimBirthday, memberClaims } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return respond((store, now) => {
    const m = requireCustomer(req, store);
    return { specialIds: memberClaims(store, m.id), birthdayAvailable: canClaimBirthday(store, m.id, now) };
  });
}
