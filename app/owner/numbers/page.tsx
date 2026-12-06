"use client";

import { useCallback, useEffect, useState } from "react";
import { Notice, OwnerShell, Spinner } from "@/components/ui";
import { Icon } from "@/components/Glyphs";
import { useRequireRole } from "@/components/SessionProvider";
import { ApiError, api } from "@/lib/client";
import type { OwnerNumbers } from "@/lib/types";

export default function OwnerNumbersPage() {
  const { session, signOut } = useRequireRole(["owner"]);
  const [n, setN] = useState<OwnerNumbers | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      setN(await api<OwnerNumbers>("/owner/numbers"));
      setError("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load the numbers.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  if (!session) return <Spinner />;

  const tiles: { label: string; value: number; hint?: string }[] = n
    ? [
        { label: "New this week", value: n.newThisWeek },
        { label: "Active in 30 days", value: n.active30d },
        { label: "Stamps today", value: n.stampsToday },
        { label: "Stamps, last 7 days", value: n.stamps7d },
        { label: "Stamps, last 30 days", value: n.stamps30d },
        { label: "Rewards redeemed", value: n.rewardsRedeemed },
        { label: "Birthday treats redeemed", value: n.birthdaysRedeemed },
        { label: "Specials redeemed", value: n.specialsRedeemed },
      ]
    : [];

  return (
    <OwnerShell onSignOut={signOut} name={session.name}>
      <div className="greeting">
        <div>
          <p className="eyebrow">Owner</p>
          <h1 className="title">Numbers</h1>
        </div>
        <button className="icon-btn" onClick={load} disabled={busy} aria-label="Refresh numbers">
          <span className={busy ? "spin-icon" : ""}><Icon name="refresh" size={20} /></span>
        </button>
      </div>
      {error && <Notice>{error}</Notice>}
      {!n && !error && <Spinner />}
      {n && (
        <>
          <section className="hero-stat">
            <div>
              <p className="eyebrow eyebrow-light">Members</p>
              <p className="hero-num">{n.members}</p>
              <p className="hero-sub">people with a card</p>
            </div>
            <div className="hero-glyph" aria-hidden="true"><Icon name="users" size={64} /></div>
          </section>
          <div className="numgrid">
            {tiles.map((t) => (
              <div className="numtile" key={t.label}>
                <span className="numtile-num">{t.value}</span>
                <span className="numtile-label">{t.label}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </OwnerShell>
  );
}
