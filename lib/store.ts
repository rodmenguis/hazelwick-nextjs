import crypto from "node:crypto";
import seedJson from "../seed.json";
import { AppError } from "./errors";
import { startOfLocalDay, tzParts } from "./tz";
import type {
  ActivityItem,
  Balance,
  Code,
  Member,
  MemberBrief,
  OwnerNumbers,
  Settings,
  Special,
  SpecialStatus,
  StaffMember,
  StampEvent,
  TillLookup,
} from "./types";

type SeedMember = Member & { birthdayThisMonth?: boolean };

export interface Seed {
  meta: { brand: string; anchor: string; timezone: string; version: number };
  settings: Settings;
  staff: StaffMember[];
  members: SeedMember[];
  specials: Special[];
  codes: Code[];
  stampEvents: StampEvent[];
}

export interface Store {
  tz: string;
  settings: Settings;
  staff: StaffMember[];
  members: Member[];
  specials: Special[];
  codes: Code[];
  events: StampEvent[];
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const PREFIX: Record<Code["kind"], string> = { reward: "RDM-", birthday: "BD-", special: "SP-" };
const DUPLICATE_WINDOW_MS = 2 * 60 * 1000;
const UNDO_WINDOW_MS = 10 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

function shiftIso(iso: string | null, shift: number): string | null {
  if (iso === null) return null;
  return new Date(new Date(iso).getTime() + shift).toISOString();
}

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Build a fresh store from seed data, shifted so the anchor equals `now`. */
export function createStore(seed: Seed = seedJson as unknown as Seed, now: Date = new Date()): Store {
  const shift = now.getTime() - new Date(seed.meta.anchor).getTime();
  const tz = seed.meta.timezone;
  const p = tzParts(now, tz);
  const s = (v: string) => shiftIso(v, shift) as string;

  const members: Member[] = seed.members.map((m) => {
    let dob = m.dateOfBirth;
    if (m.birthdayThisMonth) {
      const [y, , d] = dob.split("-").map(Number);
      const day = Math.min(d, daysInMonth(y, p.month));
      dob = `${y}-${String(p.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    return {
      id: m.id,
      fullName: m.fullName,
      dateOfBirth: dob,
      email: m.email,
      phone: m.phone,
      memberCode: m.memberCode,
      createdAt: s(m.createdAt),
      emailOptIn: m.emailOptIn,
      deletedAt: shiftIso(m.deletedAt, shift),
    };
  });

  return {
    tz,
    settings: { ...seed.settings },
    staff: seed.staff.map((x) => ({ ...x, createdAt: s(x.createdAt), revokedAt: shiftIso(x.revokedAt, shift) })),
    members,
    specials: seed.specials.map((x) => ({
      ...x,
      startsAt: shiftIso(x.startsAt, shift),
      endsAt: shiftIso(x.endsAt, shift),
      createdAt: s(x.createdAt),
    })),
    codes: seed.codes.map((c) => ({
      ...c,
      createdAt: s(c.createdAt),
      redeemedAt: shiftIso(c.redeemedAt, shift),
    })),
    events: seed.stampEvents.map((e) => ({ ...e, createdAt: s(e.createdAt) })),
  };
}

/* ---------- helpers ---------- */

export function findMember(store: Store, id: string): Member {
  const m = store.members.find((x) => x.id === id && !x.deletedAt);
  if (!m) throw new AppError("NOT_FOUND");
  return m;
}

export function findStaff(store: Store, id: string): StaffMember | undefined {
  return store.staff.find((x) => x.id === id);
}

export function brief(m: Member): MemberBrief {
  return { id: m.id, fullName: m.fullName, memberCode: m.memberCode };
}

export function getBalance(store: Store, memberId: string): Balance {
  let current = 0;
  let stamps = 0;
  let undos = 0;
  for (const e of store.events) {
    if (e.memberId !== memberId) continue;
    current += e.delta;
    if (e.kind === "stamp") stamps++;
    if (e.kind === "undo") undos++;
  }
  const per = store.settings.stampsPerCard;
  return {
    currentStamps: current,
    totalEarned: stamps - undos,
    rewardsAvailable: Math.max(0, Math.floor(current / per)),
  };
}

export function specialStatus(sp: Special, now: Date): SpecialStatus {
  if (!sp.active) return "withdrawn";
  if (sp.startsAt && now.getTime() < new Date(sp.startsAt).getTime()) return "upcoming";
  if (sp.endsAt && now.getTime() >= new Date(sp.endsAt).getTime()) return "ended";
  return "active";
}

export function listActiveSpecials(store: Store, now: Date): Special[] {
  return store.specials
    .filter((sp) => specialStatus(sp, now) === "active")
    .sort((a, b) => {
      if (a.endsAt === null && b.endsAt === null) return 0;
      if (a.endsAt === null) return 1;
      if (b.endsAt === null) return -1;
      return new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime();
    });
}

export function getSpecial(store: Store, id: string, now: Date) {
  const sp = store.specials.find((x) => x.id === id);
  if (!sp) throw new AppError("NOT_FOUND", "We could not find that special.");
  return { ...sp, status: specialStatus(sp, now) };
}

function nextId(prefix: string, items: { id: string }[]): string {
  let max = 0;
  for (const it of items) {
    const n = Number(it.id.slice(prefix.length));
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

function generateCode(store: Store, kind: Code["kind"]): string {
  for (;;) {
    let body = "";
    for (let i = 0; i < 6; i++) body += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    const code = PREFIX[kind] + body;
    if (!store.codes.some((c) => c.code === code)) return code;
  }
}

function newCode(store: Store, kind: Code["kind"], memberId: string, specialId: string | null, now: Date): Code {
  const code: Code = {
    id: nextId("cod_", store.codes),
    code: generateCode(store, kind),
    kind,
    memberId,
    specialId,
    createdAt: now.toISOString(),
    redeemedAt: null,
    redeemedByStaffId: null,
  };
  store.codes.push(code);
  return code;
}

function newEvent(
  store: Store,
  memberId: string,
  staffId: string | null,
  kind: StampEvent["kind"],
  delta: number,
  now: Date,
  undoesEventId: string | null = null,
): StampEvent {
  const ev: StampEvent = {
    id: nextId("evt_", store.events),
    memberId,
    staffId,
    kind,
    delta,
    createdAt: now.toISOString(),
    undoesEventId,
  };
  store.events.push(ev);
  return ev;
}

/* ---------- customer ---------- */

export function memberActivity(store: Store, memberId: string, limit: number): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const e of store.events) {
    if (e.memberId !== memberId) continue;
    if (e.kind === "stamp") items.push({ id: e.id, kind: "stamp", title: "Stamp added", at: e.createdAt, delta: e.delta });
    else if (e.kind === "undo") items.push({ id: e.id, kind: "undo", title: "Stamp removed", at: e.createdAt, delta: e.delta });
    else items.push({ id: e.id, kind: "reward", title: `Reward redeemed: ${store.settings.rewardName}`, at: e.createdAt, delta: null });
  }
  for (const c of store.codes) {
    if (c.memberId !== memberId) continue;
    if (c.kind === "special") {
      const sp = store.specials.find((x) => x.id === c.specialId);
      items.push({ id: c.id, kind: "special", title: `Special claimed: ${sp?.title ?? "Special"}`, at: c.createdAt, delta: null });
    } else if (c.kind === "birthday") {
      items.push({ id: c.id, kind: "birthday", title: "Birthday treat", at: c.createdAt, delta: null });
    }
  }
  items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  return items.slice(0, limit);
}

export function memberCodes(store: Store, memberId: string): Code[] {
  return store.codes
    .filter((c) => c.memberId === memberId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function redeemReward(store: Store, memberId: string, now: Date): Code {
  const bal = getBalance(store, memberId);
  const per = store.settings.stampsPerCard;
  if (bal.currentStamps < per) throw new AppError("NOT_ENOUGH_STAMPS");
  newEvent(store, memberId, null, "reward_debit", -per, now);
  return newCode(store, "reward", memberId, null, now);
}

export function canClaimBirthday(store: Store, memberId: string, now: Date): boolean {
  const m = store.members.find((x) => x.id === memberId && !x.deletedAt);
  if (!m) return false;
  const p = tzParts(now, store.tz);
  if (Number(m.dateOfBirth.split("-")[1]) !== p.month) return false;
  return !store.codes.some(
    (c) => c.memberId === memberId && c.kind === "birthday" && tzParts(new Date(c.createdAt), store.tz).year === p.year,
  );
}

export function claimBirthday(store: Store, memberId: string, now: Date): Code {
  const m = findMember(store, memberId);
  const p = tzParts(now, store.tz);
  if (Number(m.dateOfBirth.split("-")[1]) !== p.month) throw new AppError("NOT_BIRTHDAY_MONTH");
  if (!canClaimBirthday(store, memberId, now)) throw new AppError("ALREADY_CLAIMED_THIS_YEAR");
  return newCode(store, "birthday", memberId, null, now);
}

export function claimSpecial(store: Store, memberId: string, specialId: string, now: Date): Code {
  const sp = store.specials.find((x) => x.id === specialId);
  if (!sp) throw new AppError("NOT_FOUND", "We could not find that special.");
  if (specialStatus(sp, now) !== "active") throw new AppError("SPECIAL_NOT_ACTIVE");
  if (store.codes.some((c) => c.memberId === memberId && c.kind === "special" && c.specialId === specialId)) {
    throw new AppError("ALREADY_CLAIMED");
  }
  return newCode(store, "special", memberId, specialId, now);
}

export function memberClaims(store: Store, memberId: string): string[] {
  const ids = store.codes
    .filter((c) => c.memberId === memberId && c.kind === "special" && c.specialId)
    .map((c) => c.specialId as string);
  return Array.from(new Set(ids));
}

/* ---------- staff ---------- */

export function normalizeLookup(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

function codeLabel(store: Store, c: Code): string {
  if (c.kind === "reward") return store.settings.rewardName;
  if (c.kind === "birthday") return "Birthday treat";
  return store.specials.find((x) => x.id === c.specialId)?.title ?? "Special";
}

export function tillLookup(store: Store, raw: string): TillLookup {
  const norm = normalizeLookup(raw);
  if (!norm) throw new AppError("INVALID_INPUT", "Type a member code or a reward code.");
  if (/^\d{6}$/.test(norm)) {
    const m = store.members.find((x) => x.memberCode === norm && !x.deletedAt);
    if (!m) throw new AppError("NOT_FOUND");
    const balance = getBalance(store, m.id);
    const per = store.settings.stampsPerCard;
    return {
      type: "member",
      member: brief(m),
      balance,
      stampsPerCard: per,
      maxStampsPerOrder: store.settings.maxStampsPerOrder,
      toNextTreat: Math.max(0, per - balance.currentStamps),
    };
  }
  const c = store.codes.find((x) => x.code === norm);
  if (!c) throw new AppError("NOT_FOUND");
  const owner = store.members.find((x) => x.id === c.memberId);
  return {
    type: "code",
    code: c,
    label: codeLabel(store, c),
    memberName: owner?.fullName ?? "Member",
    redeemed: c.redeemedAt !== null,
  };
}

function memberByCode(store: Store, memberCode: unknown): Member {
  if (typeof memberCode !== "string") throw new AppError("INVALID_INPUT");
  const norm = normalizeLookup(memberCode);
  const m = store.members.find((x) => x.memberCode === norm && !x.deletedAt);
  if (!m) throw new AppError("NOT_FOUND", "We could not find that member.");
  return m;
}

export function creditStamps(
  store: Store,
  staffId: string,
  memberCode: unknown,
  qty: unknown,
  confirmCode: unknown,
  now: Date,
) {
  const m = memberByCode(store, memberCode);
  const max = store.settings.maxStampsPerOrder;
  if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > max) {
    throw new AppError("INVALID_INPUT", `Choose between 1 and ${max} stamps.`);
  }
  const recent = store.events.some(
    (e) =>
      e.memberId === m.id &&
      e.staffId === staffId &&
      e.kind === "stamp" &&
      now.getTime() - new Date(e.createdAt).getTime() < DUPLICATE_WINDOW_MS,
  );
  if (recent && !(typeof confirmCode === "string" && confirmCode.trim() !== "")) {
    throw new AppError("CONFIRM_REQUIRED");
  }
  const eventIds: string[] = [];
  for (let i = 0; i < qty; i++) eventIds.push(newEvent(store, m.id, staffId, "stamp", 1, now).id);
  return { balance: getBalance(store, m.id), eventIds, member: brief(m) };
}

export function undoStamp(store: Store, staffId: string, memberCode: unknown, confirmCode: unknown, now: Date) {
  const m = memberByCode(store, memberCode);
  const undone = new Set(store.events.filter((e) => e.kind === "undo" && e.undoesEventId).map((e) => e.undoesEventId));
  const stamps = store.events
    .filter((e) => e.memberId === m.id && e.kind === "stamp" && !undone.has(e.id))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const last = stamps[0];
  const bal = getBalance(store, m.id);
  if (!last || now.getTime() - new Date(last.createdAt).getTime() >= UNDO_WINDOW_MS || bal.currentStamps < 1) {
    throw new AppError("NOTHING_TO_UNDO");
  }
  if (!(typeof confirmCode === "string" && confirmCode.trim() !== "")) throw new AppError("CONFIRM_REQUIRED");
  newEvent(store, m.id, staffId, "undo", -1, now, last.id);
  return { balance: getBalance(store, m.id), undoneEventId: last.id };
}

export function redeemCode(store: Store, staffId: string, raw: unknown, now: Date) {
  if (typeof raw !== "string" || !normalizeLookup(raw)) throw new AppError("INVALID_INPUT");
  const norm = normalizeLookup(raw);
  const c = store.codes.find((x) => x.code === norm);
  if (!c) throw new AppError("NOT_FOUND");
  if (c.redeemedAt) throw new AppError("ALREADY_REDEEMED");
  if (c.kind === "special") {
    const sp = store.specials.find((x) => x.id === c.specialId);
    if (!sp || !sp.active || (sp.endsAt && now.getTime() >= new Date(sp.endsAt).getTime())) {
      throw new AppError("SPECIAL_ENDED");
    }
  }
  c.redeemedAt = now.toISOString();
  c.redeemedByStaffId = staffId;
  const owner = store.members.find((x) => x.id === c.memberId);
  return { code: c, label: codeLabel(store, c), memberName: owner?.fullName ?? "Member" };
}

/* ---------- owner ---------- */

export function ownerNumbers(store: Store, now: Date): OwnerNumbers {
  const t = now.getTime();
  const midnight = startOfLocalDay(now, store.tz).getTime();
  const net = (since: number) => {
    let n = 0;
    for (const e of store.events) {
      const at = new Date(e.createdAt).getTime();
      if (at >= since && at <= t) n += e.kind === "stamp" ? 1 : e.kind === "undo" ? -1 : 0;
    }
    return n;
  };
  const live = store.members.filter((m) => !m.deletedAt);
  const active = new Set(
    store.events.filter((e) => e.kind === "stamp" && t - new Date(e.createdAt).getTime() <= 30 * DAY).map((e) => e.memberId),
  );
  const redeemed = (kind: Code["kind"]) => store.codes.filter((c) => c.kind === kind && c.redeemedAt).length;
  return {
    members: live.length,
    newThisWeek: live.filter((m) => t - new Date(m.createdAt).getTime() <= 7 * DAY).length,
    active30d: active.size,
    stampsToday: net(midnight),
    stamps7d: net(t - 7 * DAY),
    stamps30d: net(t - 30 * DAY),
    rewardsRedeemed: redeemed("reward"),
    birthdaysRedeemed: redeemed("birthday"),
    specialsRedeemed: redeemed("special"),
  };
}

/* ---------- singleton ---------- */

const g = globalThis as unknown as { __hazelwickStore?: Store; __hazelwickSecret?: string };

export function getStore(): Store {
  if (!g.__hazelwickStore) g.__hazelwickStore = createStore();
  return g.__hazelwickStore;
}

export function resetStore(now: Date = new Date()): Store {
  g.__hazelwickStore = createStore(seedJson as unknown as Seed, now);
  return g.__hazelwickStore;
}

export function tokenSecret(): string {
  if (!g.__hazelwickSecret) g.__hazelwickSecret = crypto.randomBytes(32).toString("hex");
  return g.__hazelwickSecret;
}
