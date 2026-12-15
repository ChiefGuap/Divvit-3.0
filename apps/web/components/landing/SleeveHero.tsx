"use client";

/* The homepage hero: a scroll story in five sections.
   Each scroll plays the next stretch of a clip (a barista sets the cup down,
   turns it to face us, lets go; a customer reaches in, picks it up), then rests
   on a still with one caption. The last section shows an example campaign.

   The markup lives here; lib/landing/sleeve-hero.ts plays it (GSAP +
   ScrollTrigger, loaded on the client only). With reduced motion or Save-Data
   on, nothing plays: the poster shows with every caption.
   Frames: public/video/sleeve/{d,m}/001-145.webp (seconds 1.0-7.0 of the clip
   at 24fps; desktop 1600w, phones a 720px square that follows the cup), poster:
   public/video/sleeve-anatomy-poster.webp (second 4.75). */

import React from "react";
import { marketplace } from "@/lib/urls";
import "./sleeve-hero.css";

export const POSTER = "/video/sleeve-anatomy-poster.webp";
const FIRST = "/video/sleeve/d/001.webp", FIRST_PHONE = "/video/sleeve/m/001.webp";

/** One section and its caption. `rest` is the second of the clip it stops on
    (checked against frames taken every 0.5s); `y` is where the caption sits, as
    a fraction of the hero's height (desktop; the QR line rides high to clear
    the customer's hand). With motion off, they stack in order instead. */
export type Beat = { key: string; label: string; text: string; rest: number; y: number };

export const BEATS: Beat[] = [
  { key: "hand", label: "On the counter", text: "Your brand, in the hand of every coffee drinker nearby.", rest: 3, y: 0.26 },
  { key: "logo", label: "Logo", text: "Seen up close, for the whole coffee.", rest: 3.75, y: 0.26 },
  { key: "tagline", label: "Tagline", text: "Your pitch, read in their own hands.", rest: 4.75, y: 0.34 },
  { key: "qr", label: "QR code", text: "One scan to your site. Every scan tracked.", rest: 5.5, y: 0.12 },
];

/** The clip second the first frame was taken from: the cup just above the counter. */
export const CLIP_START = 1;
/** The last section: the cup is picked up and the example campaign's numbers fill in. */
export const METRICS_REST = 7;

const METRICS: { n: string; label: string }[] = [
  { n: "12", label: "cafés" },
  { n: "5,000", label: "sleeves" },
  { n: "~20,000", label: "est. impressions" },
  { n: "90", label: "QR scans" },
];

const LEAD = ["Be", "the", "startup", "people", "talk", "about"];

export function SleeveHero() {
  const root = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;
    import("@/lib/landing/sleeve-hero").then(({ mountSleeveHero }) => {
      if (!cancelled && root.current) dispose = mountSleeveHero(root.current, BEATS, METRICS_REST, CLIP_START);
    });
    return () => { cancelled = true; dispose?.(); };
  }, []);

  return (
    <main className="sv" ref={root}>
      {/* the track is what scrolls; the panel sticks inside it while the story plays */}
      <div className="sv-track" data-sv="track">
      <div className="sv-panel">
        <div className="sv-media" data-sv="media">
          {/* first frame until the sequence loads (the poster, with motion off) */}
          <picture>
            <source media="(prefers-reduced-motion: reduce)" srcSet={POSTER} />
            <source media="(max-width: 900px)" srcSet={FIRST_PHONE} />
            <img className="sv-still" data-sv="still" data-poster={POSTER} src={FIRST} width={1600} height={900} alt="" fetchPriority="high" decoding="async" />
          </picture>
          <canvas className="sv-canvas" data-sv="canvas" aria-hidden="true" />
          <ol className="sv-callouts" aria-label="What a Divvit sleeve does">
            {BEATS.map((b) => (
              <li key={b.key} className="sv-callout" data-sv="callout" style={{ "--y": b.y } as React.CSSProperties}>
                <div className="sv-card" data-sv="card">
                  <span className="k">{b.label}</span>
                  <p>{b.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <span className="sv-hint" data-sv="hint" aria-hidden="true">Scroll to see what a sleeve does <i /></span>
        </div>

        <div className="sv-copy">
          <h1 className="sv-headline">
            {LEAD.map((w, i) => (
              <React.Fragment key={w}><span className="w"><span style={{ "--d": i } as React.CSSProperties}>{w}</span></span> </React.Fragment>
            ))}
            <span className="w"><em style={{ "--d": LEAD.length } as React.CSSProperties}>
              over coffee
              <svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 8.5 C 40 3, 90 2.5, 130 5 S 185 9, 198 4" /></svg>
            </em></span>
          </h1>
          <p className="sv-sub">Your logo, one-liner and QR code on café cup sleeves, in the neighborhoods you pick.</p>
          <div className="sv-ctas">
            <a className="divvit-plainsm lg" href={marketplace("/start/startup")}><span>Start a campaign</span></a>
            <a className="divvit-ghost lg" href={marketplace("/start/cafe")}>Join as a café</a>
          </div>
        </div>

        <div className="sv-metrics" data-sv="metrics-box" role="group" aria-label="Example campaign">
          <span className="sv-metrics-k">Example campaign</span>
          <dl>
            {METRICS.map((m) => (
              <div key={m.label} className="sv-metric" data-sv="metric"><dt>{m.label}</dt><dd>{m.n}</dd></div>
            ))}
          </dl>
        </div>
      </div>
      </div>
    </main>
  );
}
