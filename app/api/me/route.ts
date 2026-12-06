import { publicMember, requireCustomer, respond } from "@/lib/http";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return respond((store) => publicMember(requireCustomer(req, store)));
}
