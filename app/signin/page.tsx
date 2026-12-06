"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, Wordmark } from "@/components/Glyphs";
import { Notice } from "@/components/ui";
import { ResetButton } from "@/components/ResetButton";
import { ApiError, createSession, publicGet, saveSession } from "@/lib/client";
import { formatMemberCode } from "@/lib/format";
import type { MemberBrief, Role } from "@/lib/types";

export default function SignIn() {
  const router = useRouter();
  const [members, setMembers] = useState<MemberBrief[]>([]);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState("mem_001");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState<string | null>(null);

  useEffect(() => {
    publicGet<MemberBrief[]>("/demo/members").then(setMembers).catch(() => setError("We could not load the member list."));
    const n = new URLSearchParams(window.location.search).get("next");
    if (n && n.startsWith("/") && !n.startsWith("//")) setNext(n);
  }, []);

  async function go(role: Role, memberId?: string) {
    setBusy(true);
    setError("");
    try {
      const s = await createSession({ role, memberId });
      const name = s.member?.fullName ?? s.staff?.fullName ?? "";
      saveSession({ role, memberId: s.member?.id, staffId: s.staff?.id, name, token: s.token });
      const home = role === "customer" ? "/card" : role === "staff" ? "/till" : "/owner/numbers";
      router.push(role === "customer" && next ? next : home);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
      setBusy(false);
    }
  }

  const chosen = members.find((m) => m.id === picked);

  return (
    <div className="narrow">
      <header className="narrow-top">
        <Link href="/" className="back" aria-label="Back to welcome">
          <Icon name="back" />
        </Link>
        <Wordmark />
      </header>
      <main>
        <p className="eyebrow">Demo sign in</p>
        <h1 className="title">Who are you today?</h1>
        <p className="lede-sm">No passwords here. Pick a role to look around.</p>
        {error && <Notice>{error}</Notice>}

        <div className="roles">
          <section className={`role${open ? " open" : ""}`}>
            <button className="role-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              <span className="role-icon"><Icon name="user" /></span>
              <span className="role-text">
                <strong>Continue as customer</strong>
                <span>See the stamp card, specials and rewards.</span>
              </span>
              <span className="chev" aria-hidden="true"><Icon name="arrow" size={18} /></span>
            </button>
            {open && (
              <div className="role-body">
                <ul className="members" role="radiogroup" aria-label="Choose a member">
                  {members.map((m) => (
                    <li key={m.id}>
                      <button
                        role="radio"
                        aria-checked={picked === m.id}
                        className={`member${picked === m.id ? " on" : ""}`}
                        onClick={() => setPicked(m.id)}
                      >
                        <span className="avatar">{m.fullName.charAt(0)}</span>
                        <span className="member-name">{m.fullName}</span>
                        <span className="mono-sm">{formatMemberCode(m.memberCode)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <button className="btn btn-primary" disabled={busy || !chosen} onClick={() => go("customer", picked)}>
                  Continue as {chosen?.fullName ?? "customer"}
                </button>
              </div>
            )}
          </section>

          <button className="role" disabled={busy} onClick={() => go("staff")}>
            <span className="role-head">
              <span className="role-icon"><Icon name="store" /></span>
              <span className="role-text">
                <strong>Continue as staff</strong>
                <span>Work the till as Sam Stamper.</span>
              </span>
              <span className="chev" aria-hidden="true"><Icon name="arrow" size={18} /></span>
            </span>
          </button>

          <button className="role" disabled={busy} onClick={() => go("owner")}>
            <span className="role-head">
              <span className="role-icon"><Icon name="chart" /></span>
              <span className="role-text">
                <strong>Continue as owner</strong>
                <span>Check the numbers as Olive Owner.</span>
              </span>
              <span className="chev" aria-hidden="true"><Icon name="arrow" size={18} /></span>
            </span>
          </button>
        </div>
        <p className="center footer-reset"><ResetButton /></p>
      </main>
    </div>
  );
}
