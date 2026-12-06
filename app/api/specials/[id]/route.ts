import { respond } from "@/lib/http";
import { getSpecial } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return respond((store, now) => getSpecial(store, id, now));
}
