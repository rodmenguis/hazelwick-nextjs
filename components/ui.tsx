"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import { BunGlyph, Icon, Wordmark } from "./Glyphs";
import { CODE_LABEL } from "@/lib/format";
import type { Code } from "@/lib/types";

/* ---------- notice ---------- */

export function Notice({ tone = "danger", children }: { tone?: "danger" | "success" | "info"; children: ReactNode }) {
  return (
    <div className={`notice notice-${tone}`} role={tone === "danger" ? "alert" : "status"}>
      {children}
    </div>
  );
}

/* ---------- stamp card ---------- */

export function StampCard({
  filled,
  total,
  rewardName,
}: {
  filled: number;
  total: number;
  rewardName: string;
}) {
  const prev = useRef<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const unlocked = filled >= total;

  useEffect(() => {
    if (prev.current !== null && filled > prev.current) {
      setDropIndex(filled - 1);
      if (filled >= total) setCelebrate(true);
      const t = window.setTimeout(() => {
        setDropIndex(null);
        setCelebrate(false);
      }, 1400);
      prev.current = filled;
      return () => window.clearTimeout(t);
    }
    prev.current = filled;
  }, [filled, total]);

  const colsM = total % 4 === 0 ? 4 : total % 5 === 0 ? 5 : total % 3 === 0 ? 3 : 5;
  const colsD = total % 6 === 0 ? 6 : colsM;

  return (
    <section
      className={`stampcard${unlocked ? " unlocked" : ""}${celebrate ? " celebrate" : ""}`}
      aria-label={`Stamp card, ${Math.min(filled, total)} of ${total} stamps`}
    >
      <header className="stampcard-head">
        <div>
          <p className="eyebrow">Your stamp card</p>
          <h2 className="stampcard-reward">{rewardName}</h2>
        </div>
        <span className={`pill ${unlocked ? "pill-primary" : "pill-soft"}`}>
          {unlocked ? "Reward ready" : `${Math.min(filled, total)} of ${total}`}
        </span>
      </header>
      <div className="slots" style={{ ["--cols-m" as string]: colsM, ["--cols-d" as string]: colsD }}>
        {Array.from({ length: total }, (_, i) => {
          const on = i < filled;
          return (
            <span key={i} className={`slot${on ? " on" : ""}${dropIndex === i ? " drop" : ""}`} aria-hidden="true">
              {on && <BunGlyph size={22} color="#8A3B12" ring={false} />}
            </span>
          );
        })}
      </div>
      <p className="stampcard-caption">
        <strong>
          {Math.min(filled, total)} of {total}
        </strong>
        <span>{unlocked ? "Show your code at the till for your treat." : `${total - filled} more to unlock your treat.`}</span>
      </p>
    </section>
  );
}

/* ---------- bottom sheet ---------- */

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grab" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}

export function CodeSheet({ code, label, onClose }: { code: Code | null; label?: string; onClose: () => void }) {
  const [qr, setQr] = useState<string>("");
  useEffect(() => {
    if (!code) return;
    let live = true;
    QRCode.toDataURL(code.code, { margin: 1, width: 360, color: { dark: "#2B1D14", light: "#FFFFFF" } })
      .then((url) => live && setQr(url))
      .catch(() => live && setQr(""));
    return () => {
      live = false;
    };
  }, [code]);

  return (
    <Sheet open={!!code} onClose={onClose} title="Your one-time code">
      {code && (
        <div className="codesheet">
          <p className="eyebrow">{label ?? CODE_LABEL[code.kind]}</p>
          <p className="code-big" aria-label={`Code ${code.code.split("").join(" ")}`}>
            {code.code}
          </p>
          <div className="qr">{qr ? <img src={qr} alt={`QR code for ${code.code}`} width={180} height={180} /> : <span className="qr-ph" />}</div>
          <p className="muted center">Show this to the till.</p>
          <button className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      )}
    </Sheet>
  );
}

/* ---------- customer chrome ---------- */

const CUSTOMER_TABS = [
  { href: "/card", label: "Card", icon: "card" },
  { href: "/rewards", label: "Rewards", icon: "gift" },
];

export function CustomerShell({ children, onSignOut }: { children: ReactNode; onSignOut: () => void }) {
  const path = usePathname();
  return (
    <div className="shell">
      <header className="topbar">
        <Link href="/card" aria-label="Hazelwick Pantry home">
          <Wordmark />
        </Link>
        <nav className="topnav" aria-label="Main">
          {CUSTOMER_TABS.map((t) => (
            <Link key={t.href} href={t.href} className={path === t.href ? "active" : ""} aria-current={path === t.href ? "page" : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>
        <button className="btn-ghost" onClick={onSignOut}>
          <Icon name="logout" size={18} /> <span>Sign out</span>
        </button>
      </header>
      <main className="page">{children}</main>
      <nav className="tabbar" aria-label="Main">
        {CUSTOMER_TABS.map((t) => (
          <Link key={t.href} href={t.href} className={path === t.href ? "active" : ""} aria-current={path === t.href ? "page" : undefined}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

const OWNER_TABS = [
  { label: "Numbers", icon: "chart", href: "/owner/numbers" },
  { label: "Staff", icon: "users" },
  { label: "Specials", icon: "tag" },
  { label: "Rewards", icon: "sliders" },
  { label: "Activity", icon: "clock" },
  { label: "Customers", icon: "user" },
];

export function OwnerShell({ children, onSignOut, name }: { children: ReactNode; onSignOut: () => void; name: string }) {
  return (
    <div className="shell shell-wide">
      <header className="topbar">
        <Link href="/owner/numbers" aria-label="Hazelwick Pantry owner home">
          <Wordmark />
        </Link>
        <span className="topbar-name muted">{name}</span>
        <Link className="btn-ghost" href="/till">
          <Icon name="store" size={18} /> <span>Open till</span>
        </Link>
        <button className="btn-ghost" onClick={onSignOut}>
          <Icon name="logout" size={18} /> <span>Sign out</span>
        </button>
      </header>
      <nav className="ownertabs" aria-label="Owner sections">
        {OWNER_TABS.map((t) =>
          t.href ? (
            <Link key={t.label} href={t.href} className="active" aria-current="page">
              <Icon name={t.icon} size={18} />
              {t.label}
            </Link>
          ) : (
            <span key={t.label} className="disabled" aria-disabled="true" title="Skipped in demo">
              <Icon name={t.icon} size={18} />
              {t.label}
              <em>Skipped in demo</em>
            </span>
          ),
        )}
      </nav>
      <main className="page page-wide">{children}</main>
    </div>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-label={label}>
      <span className="spin" />
    </div>
  );
}
