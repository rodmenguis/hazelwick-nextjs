import type { ReactNode } from "react";

/** Spiral path for the bun glyph, computed once. */
function spiral(cx: number, cy: number, rMax: number, turns: number): string {
  const steps = 60;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * turns * Math.PI * 2 - Math.PI / 2;
    const r = rMax * t;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    d += `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)} `;
  }
  return d.trim();
}

const BUN_SPIRAL = spiral(12, 12, 7.2, 2.1);

export function BunGlyph({ size = 24, color = "currentColor", ring = true }: { size?: number; color?: string; ring?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {ring && <circle cx="12" cy="12" r="9.4" stroke={color} strokeWidth="1.8" />}
      <path d={BUN_SPIRAL} stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CupGlyph({ size = 24, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z" />
      <path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" />
      <path d="M8 3.5c-.8 1 .8 1.6 0 2.8M12 3.5c-.8 1 .8 1.6 0 2.8" />
    </svg>
  );
}

export function CookieGlyph({ size = 24, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.5 12.6A8.5 8.5 0 1 1 11.4 3.5a3.2 3.2 0 0 0 4 3.9 3.2 3.2 0 0 0 5.1 5.2z" />
      <path d="M8.5 9.5h.01M10 15h.01M15 15.5h.01M13.5 11.5h.01" strokeWidth="2.4" />
    </svg>
  );
}

export function WheatGlyph({ size = 24, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21V8" />
      <path d="M12 8c-2.6 0-3.6-1.9-3.6-3.6 2.4 0 3.6 1.4 3.6 3.6zM12 8c2.6 0 3.6-1.9 3.6-3.6-2.4 0-3.6 1.4-3.6 3.6z" />
      <path d="M12 13c-2.6 0-3.6-1.9-3.6-3.6 2.4 0 3.6 1.4 3.6 3.6zM12 13c2.6 0 3.6-1.9 3.6-3.6-2.4 0-3.6 1.4-3.6 3.6z" />
      <path d="M12 18c-2.6 0-3.6-1.9-3.6-3.6 2.4 0 3.6 1.4 3.6 3.6zM12 18c2.6 0 3.6-1.9 3.6-3.6-2.4 0-3.6 1.4-3.6 3.6z" />
    </svg>
  );
}

/** Flat colour tile with a glyph, used for special images. */
export function SpecialArt({ image, size = 56 }: { image: string | null; size?: number }) {
  const map: Record<string, { bg: string; fg: string; glyph: (s: number, c: string) => ReactNode }> = {
    "special-bun.svg": { bg: "#F3C77A", fg: "#8A3B12", glyph: (s, c) => <BunGlyph size={s} color={c} /> },
    "special-coffee.svg": { bg: "#D4E3CF", fg: "#3F5B3B", glyph: (s, c) => <CupGlyph size={s} color={c} /> },
    "special-cookie.svg": { bg: "#F0D9BC", fg: "#6B2D0D", glyph: (s, c) => <CookieGlyph size={s} color={c} /> },
    "special-brunch.svg": { bg: "#FBE9C2", fg: "#8A3B12", glyph: (s, c) => <WheatGlyph size={s} color={c} /> },
  };
  const a = (image && map[image]) || map["special-bun.svg"];
  return (
    <span className="art" style={{ width: size, height: size, background: a.bg }} aria-hidden="true">
      {a.glyph(Math.round(size * 0.5), a.fg)}
    </span>
  );
}

const ICONS: Record<string, ReactNode> = {
  card: <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7zM3 10h18M7 15h4" />,
  gift: <path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C10 7 8 6 8 4.5S10 3 12 7zm0 0c2 0 4-1 4-2.5S14 3 12 7z" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  users: <path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-4A3.5 3.5 0 0 0 5 18.5V20M10.5 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 20v-1.5a3.5 3.5 0 0 0-2.5-3.3M15.5 6.2a3 3 0 0 1 0 5.6" />,
  tag: <path d="M3 12V4h8l10 10-8 8L3 12zM7.5 8h.01" />,
  sliders: <path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6" />,
  clock: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2" />,
  back: <path d="M15 5l-7 7 7 7" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  search: <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />,
  logout: <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  store: <path d="M4 10l1.5-5h13L20 10M4 10v9h16v-9M4 10c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3M10 19v-4h4v4" />,
  user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0" />,
  key: <path d="M14 10a4 4 0 1 1 1.2 2.8L5 20H3v-2l1.5-1.5L6 18l1.5-1.5L9 18l2.2-2.2A4 4 0 0 1 14 10z" />,
  refresh: <path d="M20 11a8 8 0 0 0-14.5-4M4 4v4h4M4 13a8 8 0 0 0 14.5 4M20 20v-4h-4" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  sparkle: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" />,
};

export function Icon({ name, size = 22 }: { name: keyof typeof ICONS | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

export function Wordmark({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className={`wordmark wordmark-${size}`} role="img" aria-label="Hazelwick Pantry">
      <span className="wm-top" aria-hidden="true">
        Hazelw<span className="wm-i">ı<i /></span>ck
      </span>
      <span className="wm-bottom" aria-hidden="true">Pantry</span>
    </span>
  );
}
