import { beforeEach, describe, expect, it } from "vitest";
import { POST as sessionPost } from "@/app/api/session/route";
import { GET as specialsGet } from "@/app/api/specials/route";
import { GET as specialGet } from "@/app/api/specials/[id]/route";
import { POST as claimPost } from "@/app/api/specials/[id]/claim/route";
import { GET as balanceGet } from "@/app/api/me/balance/route";
import { POST as redeemRewardPost } from "@/app/api/me/rewards/redeem/route";
import { POST as birthdayPost } from "@/app/api/me/birthday/route";
import { GET as lookupGet } from "@/app/api/till/lookup/route";
import { POST as stampsPost } from "@/app/api/till/stamps/route";
import { POST as undoPost } from "@/app/api/till/undo/route";
import { POST as tillRedeemPost } from "@/app/api/till/redeem/route";
import { GET as numbersGet } from "@/app/api/owner/numbers/route";
import { POST as resetPost } from "@/app/api/demo/reset/route";
import { GET as membersGet } from "@/app/api/demo/members/route";
import { createStore } from "@/lib/store";

const BASE = "http://localhost/api";

async function json(res: Response) {
  return { status: res.status, body: await res.json() };
}

async function login(body: object): Promise<string> {
  const res = await sessionPost(new Request(`${BASE}/session`, { method: "POST", body: JSON.stringify(body) }));
  const { status, body: b } = await json(res);
  expect(status).toBe(200);
  return b.token as string;
}

function authed(path: string, token: string, init: RequestInit = {}) {
  return new Request(`${BASE}${path}`, { ...init, headers: { Authorization: `Bearer ${token}` } });
}

function post(path: string, token: string, payload?: object) {
  return authed(path, token, { method: "POST", body: payload ? JSON.stringify(payload) : undefined });
}

beforeEach(async () => {
  await resetPost();
});

describe("seed shifting", () => {
  it("rebases timestamps so the anchor equals now and applies the birthday rule", () => {
    const now = new Date("2027-03-15T12:00:00Z");
    const store = createStore(undefined, now);
    const ava = store.members.find((m) => m.id === "mem_001")!;
    expect(ava.dateOfBirth.split("-")[1]).toBe("03");
    const ben = store.members.find((m) => m.id === "mem_002")!;
    expect(ben.dateOfBirth.split("-")[1]).toBe("06");
    // spc_001 ends 3 days after anchor, so it ends 3 days after "now"
    const sp = store.specials.find((s) => s.id === "spc_001")!;
    expect(new Date(sp.endsAt!).toISOString()).toBe("2027-03-18T12:00:00.000Z");
  });
});

describe("public endpoints", () => {
  it("lists only active specials, soonest end first, open-ended last", async () => {
    const { status, body } = await json(await specialsGet());
    expect(status).toBe(200);
    const ids = body.map((s: { id: string }) => s.id);
    expect(ids).toEqual(["spc_003", "spc_001", "spc_002"]);
  });

  it("reports special status and 404s for unknown ids", async () => {
    const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
    expect((await json(await specialGet(new Request(BASE), ctx("spc_004")))).body.status).toBe("upcoming");
    expect((await json(await specialGet(new Request(BASE), ctx("spc_005")))).body.status).toBe("ended");
    expect((await json(await specialGet(new Request(BASE), ctx("spc_006")))).body.status).toBe("withdrawn");
    const missing = await json(await specialGet(new Request(BASE), ctx("nope")));
    expect(missing.status).toBe(404);
    expect(missing.body.error).toBe("NOT_FOUND");
  });

  it("lists demo members", async () => {
    const { body } = await json(await membersGet());
    expect(body[0]).toEqual({ id: "mem_001", fullName: "Ava Demo", memberCode: "204227" });
  });
});

describe("auth", () => {
  it("rejects missing tokens and wrong roles", async () => {
    const noAuth = await json(await balanceGet(new Request(`${BASE}/me/balance`)));
    expect(noAuth.status).toBe(401);
    expect(noAuth.body.error).toBe("UNAUTHORIZED");
    const staffToken = await login({ role: "staff" });
    const wrong = await json(await balanceGet(authed("/me/balance", staffToken)));
    expect(wrong.status).toBe(403);
    expect(wrong.body.error).toBe("FORBIDDEN");
    const ownerOnly = await json(await numbersGet(authed("/owner/numbers", staffToken)));
    expect(ownerOnly.status).toBe(403);
  });

  it("refuses a forged token", async () => {
    const forged = Buffer.from(JSON.stringify({ role: "owner", id: "stf_001" })).toString("base64url") + ".abc";
    const res = await json(await numbersGet(authed("/owner/numbers", forged)));
    expect(res.status).toBe(401);
  });

  it("refuses an inactive staff member", async () => {
    const res = await sessionPost(
      new Request(`${BASE}/session`, { method: "POST", body: JSON.stringify({ role: "staff", staffId: "stf_004" }) }),
    );
    expect(res.status).toBe(403);
  });
});

describe("customer flow", () => {
  it("claims a special once, then refuses with a friendly message", async () => {
    const token = await login({ role: "customer", memberId: "mem_001" });
    const ctx = { params: Promise.resolve({ id: "spc_001" }) };
    const first = await json(await claimPost(post("/specials/spc_001/claim", token), ctx));
    expect(first.status).toBe(201);
    expect(first.body.code).toMatch(/^SP-[A-HJ-NP-Z2-9]{6}$/);
    const second = await json(await claimPost(post("/specials/spc_001/claim", token), ctx));
    expect(second.status).toBe(409);
    expect(second.body).toEqual({ error: "ALREADY_CLAIMED", message: "You have already claimed this special." });
    const ended = await json(
      await claimPost(post("/specials/spc_005/claim", token), { params: Promise.resolve({ id: "spc_005" }) }),
    );
    expect(ended.body.error).toBe("SPECIAL_NOT_ACTIVE");
  });

  it("only redeems a reward with a full card, and drops the stamps", async () => {
    const ben = await login({ role: "customer", memberId: "mem_002" });
    const before = (await json(await balanceGet(authed("/me/balance", ben)))).body;
    if (before.currentStamps < 12) {
      const refused = await json(await redeemRewardPost(post("/me/rewards/redeem", ben)));
      expect(refused.status).toBe(409);
      expect(refused.body.error).toBe("NOT_ENOUGH_STAMPS");
    }
    // Fill the card through the till, then redeem.
    const staff = await login({ role: "staff" });
    const need = 12 - before.currentStamps;
    if (need > 0) {
      const r = await json(await stampsPost(post("/till/stamps", staff, { memberCode: "241 364", qty: need })));
      expect(r.status).toBe(201);
    }
    const full = (await json(await balanceGet(authed("/me/balance", ben)))).body;
    expect(full.currentStamps).toBeGreaterThanOrEqual(12);
    const code = await json(await redeemRewardPost(post("/me/rewards/redeem", ben)));
    expect(code.status).toBe(201);
    expect(code.body.code).toMatch(/^RDM-/);
    const after = (await json(await balanceGet(authed("/me/balance", ben)))).body;
    expect(after.currentStamps).toBe(full.currentStamps - 12);
  });

  it("allows the birthday treat once in the birthday month", async () => {
    const ava = await login({ role: "customer", memberId: "mem_001" });
    const first = await json(await birthdayPost(post("/me/birthday", ava)));
    expect(first.status).toBe(201);
    expect(first.body.code).toMatch(/^BD-/);
    const second = await json(await birthdayPost(post("/me/birthday", ava)));
    expect(second.body.error).toBe("ALREADY_CLAIMED_THIS_YEAR");
    const ben = await login({ role: "customer", memberId: "mem_002" });
    const notNow = await json(await birthdayPost(post("/me/birthday", ben)));
    expect(notNow.body.error).toBe("NOT_BIRTHDAY_MONTH");
  });
});

describe("till flow", () => {
  it("looks up members with or without a space and credits stamps with the duplicate guard", async () => {
    const staff = await login({ role: "staff" });
    const spaced = await json(await lookupGet(authed("/till/lookup?code=204%20227", staff)));
    const plain = await json(await lookupGet(authed("/till/lookup?code=204227", staff)));
    expect(spaced.body.type).toBe("member");
    expect(plain.body.member.id).toBe(spaced.body.member.id);
    const start = plain.body.balance.currentStamps;

    const ok = await json(await stampsPost(post("/till/stamps", staff, { memberCode: "204227", qty: 1 })));
    expect(ok.status).toBe(201);
    expect(ok.body.balance.currentStamps).toBe(start + 1);

    const dupe = await json(await stampsPost(post("/till/stamps", staff, { memberCode: "204227", qty: 1 })));
    expect(dupe.status).toBe(409);
    expect(dupe.body.error).toBe("CONFIRM_REQUIRED");

    const confirmed = await json(
      await stampsPost(post("/till/stamps", staff, { memberCode: "204227", qty: 1, confirmCode: "1234" })),
    );
    expect(confirmed.status).toBe(201);
    expect(confirmed.body.balance.currentStamps).toBe(start + 2);

    const bad = await json(await stampsPost(post("/till/stamps", staff, { memberCode: "204227", qty: 99 })));
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe("INVALID_INPUT");
  });

  it("undoes the last stamp only with a confirm code", async () => {
    const staff = await login({ role: "staff" });
    const added = await json(await stampsPost(post("/till/stamps", staff, { memberCode: "241364", qty: 1 })));
    const needs = await json(await undoPost(post("/till/undo", staff, { memberCode: "241364" })));
    expect(needs.body.error).toBe("CONFIRM_REQUIRED");
    const undone = await json(await undoPost(post("/till/undo", staff, { memberCode: "241364", confirmCode: "x" })));
    expect(undone.status).toBe(200);
    expect(undone.body.undoneEventId).toBe(added.body.eventIds[0]);
  });

  it("redeems a code once and refuses the second attempt", async () => {
    const staff = await login({ role: "staff" });
    const customer = await login({ role: "customer", memberId: "mem_001" });
    const claimed = await json(
      await claimPost(post("/specials/spc_003/claim", customer), { params: Promise.resolve({ id: "spc_003" }) }),
    );
    const code = claimed.body.code as string;
    const look = await json(await lookupGet(authed(`/till/lookup?code=${encodeURIComponent(code.toLowerCase())}`, staff)));
    expect(look.body.type).toBe("code");
    expect(look.body.label).toBe("Cookie happy hour");
    const first = await json(await tillRedeemPost(post("/till/redeem", staff, { code })));
    expect(first.status).toBe(200);
    expect(first.body.code.redeemedAt).toBeTruthy();
    const second = await json(await tillRedeemPost(post("/till/redeem", staff, { code })));
    expect(second.status).toBe(409);
    expect(second.body.error).toBe("ALREADY_REDEEMED");
    const nope = await json(await tillRedeemPost(post("/till/redeem", staff, { code: "RDM-ZZZZZZ" })));
    expect(nope.status).toBe(404);
  });
});

describe("owner numbers", () => {
  it("matches counts computed from the seed data and resets cleanly", async () => {
    const owner = await login({ role: "owner" });
    const base = (await json(await numbersGet(authed("/owner/numbers", owner)))).body;
    expect(base.members).toBe(20);
    expect(base.rewardsRedeemed).toBeGreaterThanOrEqual(1);

    const staff = await login({ role: "staff" });
    await stampsPost(post("/till/stamps", staff, { memberCode: "315638", qty: 3 }));
    const after = (await json(await numbersGet(authed("/owner/numbers", owner)))).body;
    expect(after.stamps7d).toBe(base.stamps7d + 3);
    expect(after.stamps30d).toBe(base.stamps30d + 3);

    await resetPost();
    const again = (await json(await numbersGet(authed("/owner/numbers", owner)))).body;
    expect(again.stamps7d).toBe(base.stamps7d);
  });
});
