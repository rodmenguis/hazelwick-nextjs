const TZ = "America/Chicago";

export function formatMemberCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

function parts(d: Date) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(d);
  const get = (t: string) => Number(f.find((p) => p.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day") };
}

function dayNumber(d: Date): number {
  const p = parts(d);
  return Date.UTC(p.y, p.m - 1, p.d) / 86400000;
}

function clock(d: Date): string {
  return d
    .toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" })
    .replace(/ /g, " ");
}

/** "Today, 2:14 PM", "Yesterday, 4:47 PM", "Tue, 4:47 PM" within a week, else "14 May, 4:47 PM". */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const diff = dayNumber(now) - dayNumber(d);
  if (diff === 0) return `Today, ${clock(d)}`;
  if (diff === 1) return `Yesterday, ${clock(d)}`;
  if (diff === -1) return `Tomorrow, ${clock(d)}`;
  if (Math.abs(diff) < 7) {
    const wd = d.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" });
    return `${wd}, ${clock(d)}`;
  }
  const day = d.toLocaleDateString("en-US", { timeZone: TZ, day: "numeric" });
  const mon = d.toLocaleDateString("en-US", { timeZone: TZ, month: "short" });
  return `${day} ${mon}, ${clock(d)}`;
}

export function endsText(endsAt: string | null, now: Date = new Date()): string {
  return endsAt ? `Ends ${formatWhen(endsAt, now)}` : "While it lasts";
}

export function availabilityText(startsAt: string | null, endsAt: string | null, now: Date = new Date()): string {
  if (!startsAt && !endsAt) return "While it lasts";
  const parts: string[] = [];
  if (startsAt) parts.push(`Starts ${formatWhen(startsAt, now)}`);
  if (endsAt) parts.push(`Ends ${formatWhen(endsAt, now)}`);
  return parts.join(". ");
}

export function firstName(full: string): string {
  return full.split(" ")[0] ?? full;
}

export const CODE_LABEL: Record<"reward" | "birthday" | "special", string> = {
  reward: "Free treat",
  birthday: "Birthday treat",
  special: "Special",
};
