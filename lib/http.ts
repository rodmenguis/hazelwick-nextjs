import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { AppError } from "./errors";
import { getStore, tokenSecret, type Store } from "./store";
import type { Member, Role, StaffMember } from "./types";

export function signToken(role: Role, id: string): string {
  const body = Buffer.from(JSON.stringify({ role, id })).toString("base64url");
  const sig = crypto.createHmac("sha256", tokenSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export interface Auth {
  role: Role;
  id: string;
}

export function readToken(req: Request): Auth {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const [body, sig] = token.split(".");
  if (!body || !sig) throw new AppError("UNAUTHORIZED");
  const expected = crypto.createHmac("sha256", tokenSecret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new AppError("UNAUTHORIZED");
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString());
    if (!["customer", "staff", "owner"].includes(parsed.role) || typeof parsed.id !== "string") throw new Error();
    return parsed as Auth;
  } catch {
    throw new AppError("UNAUTHORIZED");
  }
}

export function publicMember(m: Member): Member {
  const { id, fullName, dateOfBirth, email, phone, memberCode, createdAt, emailOptIn, deletedAt } = m;
  return { id, fullName, dateOfBirth, email, phone, memberCode, createdAt, emailOptIn, deletedAt };
}

export function requireCustomer(req: Request, store: Store): Member {
  const a = readToken(req);
  if (a.role !== "customer") throw new AppError("FORBIDDEN");
  const m = store.members.find((x) => x.id === a.id && !x.deletedAt);
  if (!m) throw new AppError("UNAUTHORIZED");
  return m;
}

/** Staff routes accept staff or owner tokens; owner routes need an owner token. */
export function requireStaff(req: Request, store: Store, ownerOnly = false): StaffMember {
  const a = readToken(req);
  if (a.role === "customer" || (ownerOnly && a.role !== "owner")) throw new AppError("FORBIDDEN");
  const s = store.staff.find((x) => x.id === a.id && x.active && !x.revokedAt);
  if (!s) throw new AppError("UNAUTHORIZED");
  if (ownerOnly && s.role !== "owner") throw new AppError("FORBIDDEN");
  return s;
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const text = await req.text();
    if (!text.trim()) return {};
    const v = JSON.parse(text);
    if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  } catch {
    /* fall through */
  }
  throw new AppError("INVALID_INPUT", "The request body must be a JSON object.");
}

type Handler = (store: Store, now: Date) => unknown | Promise<unknown>;

/** Wraps a route handler: runs it with the store, maps AppError to the error shape. */
export async function respond(handler: Handler, status = 200): Promise<NextResponse> {
  const headers = { "Cache-Control": "no-store" };
  try {
    const body = await handler(getStore(), new Date());
    return NextResponse.json(body, { status, headers });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.token, message: err.message }, { status: err.status, headers });
    }
    console.error(err);
    return NextResponse.json({ error: "INVALID_INPUT", message: "Something went wrong." }, { status: 500, headers });
  }
}

/** Reads the JSON body, returning the error instead of throwing so it can be raised inside `respond`. */
export async function tryJson(req: Request): Promise<Record<string, unknown> | AppError> {
  try {
    return await readJson(req);
  } catch (e) {
    return e instanceof AppError ? e : new AppError("INVALID_INPUT");
  }
}
