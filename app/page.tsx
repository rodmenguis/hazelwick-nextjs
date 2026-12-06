import Link from "next/link";
import { getStore } from "@/lib/store";
import { BunGlyph, CupGlyph, Icon, Wordmark } from "@/components/Glyphs";
import { ResetButton } from "@/components/ResetButton";

export const dynamic = "force-dynamic";

export default function Welcome() {
  const { welcomeHeadline, rewardName, stampsPerCard } = getStore().settings;
  const demoFilled = 7;
  return (
    <div className="welcome">
      <div className="welcome-glow" aria-hidden="true" />
      <header className="welcome-top">
        <Wordmark size="lg" />
        <span className="pill pill-soft">Demo</span>
      </header>
      <main className="welcome-main">
        <div className="welcome-copy">
          <p className="eyebrow">Hazelwick Pantry Rewards</p>
          <h1 className="display">{welcomeHeadline}</h1>
          <p className="lede">
            Collect a stamp with every order. Fill your card and the {rewardName.toLowerCase()} is on us.
          </p>
          <div className="stack">
            <Link className="btn btn-primary" href="/signin">
              Join the club
            </Link>
            <Link className="btn btn-secondary" href="/signin">
              I already have an account
            </Link>
          </div>
          <p className="fineprint">Fictional cafe. Demo data resets any time.</p>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="mini-card">
            <div className="mini-head">
              <span>Your stamp card</span>
              <CupGlyph size={20} color="#6E5A4B" />
            </div>
            <div className="mini-slots">
              {Array.from({ length: stampsPerCard }, (_, i) => (
                <span key={i} className={`slot${i < demoFilled ? " on" : ""}`}>
                  {i < demoFilled && <BunGlyph size={20} color="#8A3B12" ring={false} />}
                </span>
              ))}
            </div>
            <div className="mini-foot">
              <strong>{demoFilled} of {stampsPerCard}</strong>
              <span>{rewardName}</span>
            </div>
          </div>
          <div className="mini-chip">
            <Icon name="sparkle" size={16} /> Stamp added
          </div>
        </div>
      </main>
      <footer className="welcome-foot">
        <ResetButton />
      </footer>
    </div>
  );
}
