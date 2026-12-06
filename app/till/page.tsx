"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, Wordmark } from "@/components/Glyphs";
import { Notice, Sheet, Spinner } from "@/components/ui";
import { useRequireRole } from "@/components/SessionProvider";
import { ApiError, api, post } from "@/lib/client";
import { formatMemberCode } from "@/lib/format";
import type { Balance, Code, TillLookup } from "@/lib/types";

type MemberResult = Extract<TillLookup, { type: "member" }>;
type CodeResult = Extract<TillLookup, { type: "code" }>;
type Pending = { kind: "credit" } | { kind: "undo" } | null;

export default function TillPage() {
  const { session, signOut } = useRequireRole(["staff", "owner"]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [member, setMember] = useState<MemberResult | null>(null);
  const [codeRes, setCodeRes] = useState<CodeResult | null>(null);
  const [redeemedLabel, setRedeemedLabel] = useState("");
  const [qty, setQty] = useState(1);
  const [pending, setPending] = useState<Pending>(null);
  const [confirm, setConfirm] = useState("");

  function clearAll() {
    setInput("");
    setMember(null);
    setCodeRes(null);
    setRedeemedLabel("");
    setQty(1);
    setError("");
    setSuccess("");
  }

  async function lookup(e?: React.FormEvent) {
    e?.preventDefault();
    if (!input.trim()) {
      setError("Type a member code or a reward code first.");
      return;
    }
    setBusy(true);
    setError("");
    setSuccess("");
    setRedeemedLabel("");
    try {
      const r = await api<TillLookup>(`/till/lookup?code=${encodeURIComponent(input)}`);
      if (r.type === "member") {
        setMember(r);
        setCodeRes(null);
        setQty(1);
      } else {
        setCodeRes(r);
        setMember(null);
      }
    } catch (err) {
      setMember(null);
      setCodeRes(null);
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function applyBalance(b: Balance) {
    setMember((m) =>
      m ? { ...m, balance: b, toNextTreat: Math.max(0, m.stampsPerCard - b.currentStamps) } : m,
    );
  }

  async function credit(confirmCode?: string) {
    if (!member) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const r = await post<{ balance: Balance }>("/till/stamps", {
        memberCode: member.member.memberCode,
        qty,
        confirmCode,
      });
      applyBalance(r.balance);
      setSuccess(`Credited ${qty} ${qty === 1 ? "stamp" : "stamps"} to ${member.member.fullName}.`);
      setQty(1);
      setPending(null);
      setConfirm("");
    } catch (err) {
      if (err instanceof ApiError && err.token === "CONFIRM_REQUIRED") {
        setPending({ kind: "credit" });
      } else {
        setPending(null);
        setError(err instanceof ApiError ? err.message : "Something went wrong.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function undo(confirmCode?: string) {
    if (!member) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const r = await post<{ balance: Balance }>("/till/undo", {
        memberCode: member.member.memberCode,
        confirmCode,
      });
      applyBalance(r.balance);
      setSuccess("Last stamp removed.");
      setPending(null);
      setConfirm("");
    } catch (err) {
      if (err instanceof ApiError && err.token === "CONFIRM_REQUIRED") {
        setPending({ kind: "undo" });
      } else {
        setPending(null);
        setError(err instanceof ApiError ? err.message : "Something went wrong.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function redeem() {
    if (!codeRes) return;
    setBusy(true);
    setError("");
    try {
      const r = await post<{ code: Code; label: string }>("/till/redeem", { code: codeRes.code.code });
      setRedeemedLabel(r.label);
      setCodeRes({ ...codeRes, redeemed: true, code: r.code });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
      if (err instanceof ApiError && err.token === "ALREADY_REDEEMED") setCodeRes({ ...codeRes, redeemed: true });
    } finally {
      setBusy(false);
    }
  }

  function submitConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!confirm.trim()) return;
    if (pending?.kind === "credit") credit(confirm);
    else if (pending?.kind === "undo") undo(confirm);
  }

  if (!session) return <Spinner />;

  return (
    <div className="shell shell-till">
      <header className="topbar">
        <Link href={session.role === "owner" ? "/owner/numbers" : "/till"} aria-label="Hazelwick Pantry">
          <Wordmark />
        </Link>
        <div className="till-who">
          <strong>Till</strong>
          <span className="muted">{session.name}</span>
        </div>
        {session.role === "owner" && (
          <Link className="btn-ghost" href="/owner/numbers">
            <Icon name="chart" size={18} /> <span>Numbers</span>
          </Link>
        )}
        <button className="btn-ghost" onClick={signOut}>
          <Icon name="logout" size={18} /> <span>Sign out</span>
        </button>
      </header>

      <main className="page till">
        {!member && !codeRes && (
          <div className="till-home">
            <p className="eyebrow">Till</p>
            <h1 className="title">Next customer, please</h1>
            <p className="lede-sm">Type the member code or the reward code they show you.</p>
          </div>
        )}

        <form className="lookup" onSubmit={lookup}>
          <label htmlFor="code" className="label">Code</label>
          <div className="lookup-row">
            <input
              id="code"
              className="input mono-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="482 193 or RDM-XXXX"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              inputMode="text"
            />
            <button className="btn btn-primary" type="submit" disabled={busy}>
              <Icon name="search" size={20} /> Look up
            </button>
          </div>
        </form>

        {error && <Notice>{error}</Notice>}
        {success && <Notice tone="success">{success}</Notice>}

        {member && (
          <section className="result" aria-live="polite">
            <div className="result-head">
              <span className="avatar avatar-lg">{member.member.fullName.charAt(0)}</span>
              <div>
                <h2 className="title-sm">{member.member.fullName}</h2>
                <span className="mono-sm">{formatMemberCode(member.member.memberCode)}</span>
              </div>
            </div>
            <dl className="facts">
              <div>
                <dt>Stamps</dt>
                <dd>{Math.min(member.balance.currentStamps, member.stampsPerCard)} of {member.stampsPerCard}</dd>
              </div>
              <div className={member.balance.rewardsAvailable > 0 ? "hot" : ""}>
                <dt>Rewards available</dt>
                <dd>{member.balance.rewardsAvailable}</dd>
              </div>
              <div>
                <dt>To next treat</dt>
                <dd>{member.toNextTreat}</dd>
              </div>
            </dl>
            <div className="stepper-row">
              <span className="label">How many stamps</span>
              <div className="stepper" role="group" aria-label="Stamp quantity">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Fewer stamps">
                  <Icon name="minus" size={20} />
                </button>
                <output aria-live="polite">{qty}</output>
                <button
                  onClick={() => setQty((q) => Math.min(member.maxStampsPerOrder, q + 1))}
                  disabled={qty >= member.maxStampsPerOrder}
                  aria-label="More stamps"
                >
                  <Icon name="plus" size={20} />
                </button>
              </div>
            </div>
            <div className="actions">
              <button className="btn btn-primary" disabled={busy} onClick={() => credit()}>
                {qty > 1 ? `Credit ${qty} stamps` : "Credit stamp"}
              </button>
              <div className="actions-row">
                <button className="btn btn-secondary" disabled={busy} onClick={() => undo()}>
                  Undo last stamp
                </button>
                <button className="btn btn-ghost-btn" disabled={busy} onClick={clearAll}>
                  Cancel
                </button>
              </div>
            </div>
          </section>
        )}

        {codeRes && (
          <section className="result" aria-live="polite">
            {redeemedLabel ? (
              <div className="redeemed">
                <span className="check-badge"><Icon name="check" size={32} /></span>
                <h2 className="title-sm">Redeemed</h2>
                <p className="muted">{redeemedLabel} for {codeRes.memberName}.</p>
                <button className="btn btn-primary" onClick={clearAll}>Next customer</button>
              </div>
            ) : (
              <>
                <p className="eyebrow">{codeRes.redeemed ? "Already used" : "One-time code"}</p>
                <h2 className="title-sm">{codeRes.label}</h2>
                <p className="muted">For {codeRes.memberName}</p>
                <p className="code-big code-big-sm">{codeRes.code.code}</p>
                <div className="actions">
                  <button className="btn btn-primary" disabled={busy || codeRes.redeemed} onClick={redeem}>
                    {codeRes.redeemed ? "Already redeemed" : "Mark as redeemed"}
                  </button>
                  <button className="btn btn-ghost-btn" onClick={clearAll}>Cancel</button>
                </div>
              </>
            )}
          </section>
        )}
      </main>

      <Sheet open={pending !== null} onClose={() => { setPending(null); setConfirm(""); }} title="Confirm with your code">
        <form className="confirm" onSubmit={submitConfirm}>
          <h2 className="title-sm">Enter your code to confirm</h2>
          <p className="muted">
            {pending?.kind === "undo"
              ? "Removing a stamp needs your own sign-in code."
              : "This member was stamped a moment ago. Enter your code to confirm."}
          </p>
          <label htmlFor="own" className="label">Your code</label>
          <input
            id="own"
            className="input mono-input"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="off"
            placeholder="Demo: any code works"
            autoFocus
          />
          <div className="actions">
            <button className="btn btn-primary" type="submit" disabled={busy || !confirm.trim()}>Confirm</button>
            <button className="btn btn-ghost-btn" type="button" onClick={() => { setPending(null); setConfirm(""); }}>Cancel</button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}
