"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CustomerShell, CodeSheet, Notice, Spinner, StampCard } from "@/components/ui";
import { Icon, SpecialArt } from "@/components/Glyphs";
import { useRequireRole } from "@/components/SessionProvider";
import { ApiError, api, post, publicGet } from "@/lib/client";
import { endsText, firstName, formatWhen } from "@/lib/format";
import type { ActivityItem, Balance, Code, Member, Settings, Special } from "@/lib/types";

interface Data {
  me: Member;
  balance: Balance;
  settings: Settings;
  specials: Special[];
  claimed: string[];
  activity: ActivityItem[];
}

export default function CardPage() {
  const { session, signOut } = useRequireRole(["customer"]);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<{ code: Code; label?: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [me, balance, settings, specials, claims, activity] = await Promise.all([
        api<Member>("/me"),
        api<Balance>("/me/balance"),
        publicGet<Settings>("/settings"),
        publicGet<Special[]>("/specials"),
        api<{ specialIds: string[] }>("/me/claims"),
        api<ActivityItem[]>("/me/activity?limit=5"),
      ]);
      setData({ me, balance, settings, specials, claimed: claims.specialIds, activity });
      setError("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load your card.");
    }
  }, []);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function claim(sp: Special) {
    setBusyId(sp.id);
    setError("");
    try {
      const code = await post<Code>(`/specials/${sp.id}/claim`);
      setSheet({ code, label: sp.title });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusyId(null);
    }
  }

  async function viewCode(sp: Special) {
    try {
      const codes = await api<Code[]>("/me/codes");
      const c = codes.find((x) => x.kind === "special" && x.specialId === sp.id);
      if (c) setSheet({ code: c, label: sp.title });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
    }
  }

  if (!session) return <Spinner />;

  return (
    <CustomerShell onSignOut={signOut}>
      {!data && !error && <Spinner />}
      {error && <Notice>{error}</Notice>}
      {data && (
        <>
          <div className="greeting">
            <div>
              <p className="eyebrow">Welcome back</p>
              <h1 className="title">Hi, {firstName(data.me.fullName)}</h1>
            </div>
            <button className="icon-btn" onClick={refresh} aria-label="Refresh" disabled={refreshing}>
              <span className={refreshing ? "spin-icon" : ""}><Icon name="refresh" size={20} /></span>
            </button>
          </div>

          <StampCard
            filled={Math.min(data.balance.currentStamps, data.settings.stampsPerCard)}
            total={data.settings.stampsPerCard}
            rewardName={data.settings.rewardName}
          />

          <section className="block">
            <div className="block-head">
              <h2 className="section">Specials</h2>
              <span className="muted caption">{data.specials.length} running now</span>
            </div>
            {data.specials.length === 0 ? (
              <p className="muted">Nothing special on right now. Check back soon.</p>
            ) : (
              <ul className="carousel">
                {data.specials.map((sp) => {
                  const has = data.claimed.includes(sp.id);
                  return (
                    <li key={sp.id} className="tile">
                      <Link href={`/special/${sp.id}`} className="tile-link" aria-label={`${sp.title}, details`}>
                        <div className="tile-top">
                          <SpecialArt image={sp.imagePath} size={52} />
                          <span className="badge">Special</span>
                        </div>
                        <h3 className="tile-title">{sp.title}</h3>
                        <p className="tile-desc">{sp.description}</p>
                        <p className="tile-ends">{endsText(sp.endsAt)}</p>
                      </Link>
                      {has ? (
                        <button className="btn btn-secondary btn-sm" onClick={() => viewCode(sp)}>
                          View code
                        </button>
                      ) : (
                        <button className="btn btn-primary btn-sm" disabled={busyId === sp.id} onClick={() => claim(sp)}>
                          {busyId === sp.id ? "Claiming..." : "Claim"}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="block">
            <h2 className="section">Recent activity</h2>
            {data.activity.length === 0 ? (
              <p className="muted">No activity yet. Your first stamp is waiting.</p>
            ) : (
              <ul className="activity">
                {data.activity.map((a) => (
                  <li key={a.id}>
                    <span className={`dot dot-${a.kind}`} aria-hidden="true" />
                    <div className="activity-text">
                      <strong>{a.title}</strong>
                      <span>{formatWhen(a.at)}</span>
                    </div>
                    {a.delta ? <span className={`delta${a.delta < 0 ? " neg" : ""}`}>{a.delta > 0 ? `+${a.delta}` : a.delta}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
      <CodeSheet code={sheet?.code ?? null} label={sheet?.label} onClose={() => setSheet(null)} />
    </CustomerShell>
  );
}
