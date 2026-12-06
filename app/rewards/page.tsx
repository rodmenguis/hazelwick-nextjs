"use client";

import { useCallback, useEffect, useState } from "react";
import { CustomerShell, CodeSheet, Notice, Spinner } from "@/components/ui";
import { BunGlyph } from "@/components/Glyphs";
import { useRequireRole } from "@/components/SessionProvider";
import { ApiError, api, post, publicGet } from "@/lib/client";
import { CODE_LABEL, formatWhen } from "@/lib/format";
import type { ActivityItem, Balance, Code, Settings } from "@/lib/types";

interface Data {
  balance: Balance;
  settings: Settings;
  codes: Code[];
  history: ActivityItem[];
  birthday: boolean;
}

export default function RewardsPage() {
  const { session, signOut } = useRequireRole(["customer"]);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"reward" | "birthday" | null>(null);
  const [sheet, setSheet] = useState<Code | null>(null);

  const load = useCallback(async () => {
    try {
      const [balance, settings, codes, history, claims] = await Promise.all([
        api<Balance>("/me/balance"),
        publicGet<Settings>("/settings"),
        api<Code[]>("/me/codes"),
        api<ActivityItem[]>("/me/activity?limit=100"),
        api<{ birthdayAvailable: boolean }>("/me/claims"),
      ]);
      setData({ balance, settings, codes, history, birthday: claims.birthdayAvailable });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load your rewards.");
    }
  }, []);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  async function run(kind: "reward" | "birthday") {
    setBusy(kind);
    setError("");
    try {
      const code = await post<Code>(kind === "reward" ? "/me/rewards/redeem" : "/me/birthday");
      setSheet(code);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  if (!session) return <Spinner />;

  const per = data?.settings.stampsPerCard ?? 12;
  const cur = data?.balance.currentStamps ?? 0;
  const avail = data?.balance.rewardsAvailable ?? 0;
  const need = Math.max(0, per - cur);

  return (
    <CustomerShell onSignOut={signOut}>
      <p className="eyebrow">Your rewards</p>
      <h1 className="title">Treats you have earned</h1>
      {!data && !error && <Spinner />}
      {error && <Notice>{error}</Notice>}
      {data && (
        <>
          <div className="stats">
            <div className="stat">
              <span className="stat-num">{cur}</span>
              <span className="stat-label">Stamps now</span>
            </div>
            <div className="stat">
              <span className="stat-num">{data.balance.totalEarned}</span>
              <span className="stat-label">Total earned</span>
            </div>
            <div className={`stat${avail > 0 ? " hot" : ""}`}>
              <span className="stat-num">{avail}</span>
              <span className="stat-label">Rewards available</span>
            </div>
          </div>

          <div className="actions">
            <button className="btn btn-primary" disabled={avail < 1 || busy !== null} onClick={() => run("reward")}>
              <BunGlyph size={20} color="currentColor" ring={false} /> Redeem reward
            </button>
            {avail < 1 && <p className="muted center">{need} more {need === 1 ? "stamp" : "stamps"} to unlock your treat.</p>}
            {data.birthday && (
              <button className="btn btn-secondary" disabled={busy !== null} onClick={() => run("birthday")}>
                Birthday treat
              </button>
            )}
          </div>

          <section className="block">
            <h2 className="section">Your codes</h2>
            {data.codes.length === 0 ? (
              <p className="muted">No codes yet. Redeem a reward or claim a special to get one.</p>
            ) : (
              <ul className="codes">
                {data.codes.map((c) => (
                  <li key={c.id}>
                    <div>
                      <span className="mono-sm">{c.code}</span>
                      <span className="code-meta">
                        {CODE_LABEL[c.kind]} · {formatWhen(c.createdAt)}
                      </span>
                    </div>
                    <div className="row-end">
                      {c.redeemedAt && <span className="pill pill-sage">Used</span>}
                      <button className="btn btn-secondary btn-sm" onClick={() => setSheet(c)}>
                        Show
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="block">
            <h2 className="section">History</h2>
            <ul className="activity">
              {data.history.map((a) => (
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
          </section>
        </>
      )}
      <CodeSheet code={sheet} onClose={() => setSheet(null)} />
    </CustomerShell>
  );
}
