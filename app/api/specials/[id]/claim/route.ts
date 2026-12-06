import { requireCustomer, respond } from "@/lib/http";
import { claimSpecial } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return respond((store, now) => {
    const m = requireCustomer(req, store);
    return claimSpecial(store, m.id, id, now);
  }, 201);
}
