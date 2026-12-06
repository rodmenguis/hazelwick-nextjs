"use client";

import type { Role, SessionInfo } from "./types";

export class ApiError extends Error {
  token: string;
  status: number;
  constructor(token: string, message: string, status: number) {
    super(message);
    this.token = token;
    this.status = status;
  }
}

export interface StoredSession {
  role: Role;
  memberId?: string;
  staffId?: string;
  name: string;
  token: string;
}

const KEY = "hpr.session";

export function loadSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(s: StoredSession | null) {
  if (s) window.localStorage.setItem(KEY, JSON.stringify(s));
  else window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("hpr-session"));
}

async function raw(path: string, init: RequestInit, token?: string): Promise<Response> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (init.body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`/api${path}`, { ...init, headers, cache: "no-store" });
}

async function parse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(data?.error ?? "INVALID_INPUT", data?.message ?? "Something went wrong.", res.status);
  }
  return data as T;
}

export async function createSession(body: { role: Role; memberId?: string; staffId?: string }): Promise<SessionInfo> {
  return parse<SessionInfo>(await raw("/session", { method: "POST", body: JSON.stringify(body) }));
}

/** Authenticated call. If the server restarted and the token no longer verifies, sign in again once. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = loadSession();
  const res = await raw(path, init, session?.token);
  if (res.status === 401 && session) {
    const fresh = await createSession({ role: session.role, memberId: session.memberId, staffId: session.staffId });
    saveSession({ ...session, token: fresh.token });
    return parse<T>(await raw(path, init, fresh.token));
  }
  return parse<T>(res);
}

export function post<T>(path: string, body?: unknown): Promise<T> {
  return api<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
}

export async function publicGet<T>(path: string): Promise<T> {
  return parse<T>(await raw(path, {}));
}
