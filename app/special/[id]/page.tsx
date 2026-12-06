"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { CodeSheet, Notice, Spinner } from "@/components/ui";
import { Icon, SpecialArt, Wordmark } from "@/components/Glyphs";
import { useSession } from "@/components/SessionProvider";
import { ApiError, api, post, publicGet } from "@/lib/client";
import { availabilityText } from "@/lib/format";
import type { Code, Special, SpecialStatus } from "@/lib/types";

type Detail = Special & { status: SpecialStatus };

const STATUS_LABEL: Record<SpecialStatus, string> = {
  active: "Active",
  upcoming: "Not started",
  ended: "Ended",
  withdrawn: "Ended",
};

export default function SpecialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { session, ready } = useSession();
  const [sp, setSp] = useState<Detail | null>(null);
  const [claimed, setClaimed] = useState(false);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<Code | null>(null);

  const isCustomer = session?.role === "customer";

  const load = useCallback(async () => {
    try {
      setSp(await publicGet<Detail>(`/specials/${id}`));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setMissing(true);
      else setError(e instanceof ApiError ? e.message : "Something went wrong.");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!ready || !isCustomer) return;
    api<{ specialIds: string[] }>("/me/claims")
      .then((c) => setClaimed(c.specialIds.includes(id)))
      .catch(() => {});
  }, [ready, isCustomer, id]);

  async function claim() {
    setBusy(true);
    setError("");
    try {
      const code = await post<Code>(`/specials/${id}/claim`);
      setClaimed(true);
      setSheet(code);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
      if (e instanceof ApiError && e.token === "ALREADY_CLAIMED") setClaimed(true);
    } finally {
      setBusy(false);
    }
  }

  async function viewCode() {
    try {
      const codes = await api<Code[]>("/me/codes");
      const c = codes.find((x) => x.kind === "special" && x.specialId === id);
      if (c) setSheet(c);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
    }
  }

  const back = isCustomer ? "/card" : "/";
  let action: React.ReactNode = null;
  if (sp && ready) {
    if (!session) {
      action = (
        <Link className="btn btn-primary" href={`/signin?next=${encodeURIComponent(`/special/${id}`)}`}>
          Join to claim
        </Link>
      );
    } else if (!isCustomer) {
      action = (
        <>
          <button className="btn btn-primary" disabled>Claim</button>
          <p className="muted center">Sign in as a customer to claim specials.</p>
        </>
      );
    } else if (claimed) {
      action = <button className="btn btn-primary" onClick={viewCode}>View my code</button>;
    } else if (sp.status === "active") {
      action = (
        <button className="btn btn-primary" disabled={busy} onClick={claim}>
          {busy ? "Claiming..." : "Claim"}
        </button>
      );
    } else {
      const why =
        sp.status === "upcoming"
          ? "This special is not running yet."
          : sp.status === "withdrawn"
            ? "The shop has taken this special down."
            : "This special has ended.";
      action = (
        <>
          <button className="btn btn-primary" disabled>Claim</button>
          <p className="muted center">{why}</p>
        </>
      );
    }
  }

  return (
    <div className="narrow">
      <header className="narrow-top">
        <Link href={back} className="back" aria-label="Back">
          <Icon name="back" />
        </Link>
        <Wordmark />
      </header>
      <main>
        {!sp && !missing && !error && <Spinner />}
        {missing && (
          <>
            <h1 className="title">We could not find that special</h1>
            <p className="lede-sm">It may have been taken down.</p>
            <Link className="btn btn-secondary" href={back}>Back</Link>
          </>
        )}
        {error && <Notice>{error}</Notice>}
        {sp && (
          <article className="special">
            <div className="special-art">
              <SpecialArt image={sp.imagePath} size={96} />
              <span className="badge">Special</span>
            </div>
            <div className="special-status">
              <span className={`pill ${sp.status === "active" ? "pill-sage" : "pill-soft"}`}>{STATUS_LABEL[sp.status]}</span>
            </div>
            <h1 className="title">{sp.title}</h1>
            <p className="lede-sm">{sp.description}</p>
            <p className="avail"><Icon name="clock" size={18} /> {availabilityText(sp.startsAt, sp.endsAt)}</p>
            <div className="actions">{action}</div>
          </article>
        )}
      </main>
      <CodeSheet code={sheet} label={sp?.title} onClose={() => setSheet(null)} />
    </div>
  );
}
