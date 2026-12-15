"use client";

/* The whole /proto/d page. One pinned stage, one cup: it turns, gets its print,
   pulls back into a row, then lands on a café counter, and the last panels slide
   over it. A single GSAP timeline on the scroll position drives all of it, so
   nothing cuts. Only transform and opacity move. With reduced motion or
   Save-Data each scene is a plain, still screen. */

import React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { marketplace } from "@/lib/urls";
import { BOOK } from "../_kit/Chrome";
import { BLANK, SLEEVE } from "./colors";
import { CUP_RATIO, type RealCup } from "./real-cup";

const CAFE = marketplace("/start/cafe");
const TAU = Math.PI * 2, SIDE = [-4, -3, -2, -1, 1, 2, 3, 4];

/** Where the cup sits in each scene: centre x, bottom edge and height, in pixels. */
function places(W: number, H: number) {
  const phone = W < 800;
  const at = (x: number, bottom: number, h: number) => ({ x: x * W, y: bottom * H - h / 2, h });
  if (phone) return { hero: at(0.5, 0.97, Math.min(H * 0.51, W * 1.12)), print: at(0.5, 1.16, Math.min(H * 0.84, W * 1.75)), row: at(0.5, 0.8, H * 0.32), counter: at(0.5, 0.86, Math.min(H * 0.5, W * 1.05)) };
  return { hero: at(0.755, 0.95, Math.min(H * 0.8, W * 0.52)), print: at(0.735, 1.1, Math.min(H * 0.99, W * 0.66)), row: at(0.5, 0.9, Math.min(H * 0.46, W * 0.3)), counter: at(0.66, 0.9, Math.min(H * 0.68, W * 0.46)) };
}

export function SleeveShow() {
  const root = React.useRef<HTMLElement>(null), cv = React.useRef<HTMLCanvasElement>(null), film = React.useRef<HTMLVideoElement>(null);
  const [motion, setMotion] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)"), save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const f = () => setMotion(!mq.matches && !save); f(); mq.addEventListener("change", f); return () => mq.removeEventListener("change", f);
  }, []);

  React.useEffect(() => {
    const el = root.current, canvas = cv.current; if (!motion || !el || !canvas) return;
    gsap.registerPlugin(ScrollTrigger);
    const q = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!;
    const stage = q(".pd-stage"), hold = q(".pd-hold"), main = q(".pd-main"), sides = [...el.querySelectorAll<HTMLElement>(".pd-side")], shades = [...el.querySelectorAll<HTMLElement>(".pd-cup i")];
    let cup: RealCup | null = null, gone = false, W = 0, H = 0, base = 1, drawn = "", spot = places(1, 1);

    // everything the cup does, as plain numbers the timeline moves
    const s = { x: 0, y: 0, h: 1, tilt: 0, turn: 0, wipe: 0, gap: 2.6, warm: 0, shade: 0 };
    const apply = () => {
      const k = s.h / base, w = s.h * CUP_RATIO;
      main.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) translate(-50%, -50%) scale(${k}) rotate(${s.tilt}deg)`;
      sides.forEach((x, i) => {
        const at = s.x + SIDE[i] * w * s.gap, seen = s.gap < 2.55 && at > -w && at < W + w;
        x.style.visibility = seen ? "visible" : "hidden";
        if (seen) x.style.transform = `translate3d(${at}px, ${s.y}px, 0) translate(-50%, -50%) scale(${k})`;
      });
      shades.forEach((x) => { x.style.opacity = String(s.shade); });
      if (!cup) return;
      // the print swaps for a blank sleeve while it's facing away
      const wipe = s.turn < Math.PI ? 1 : s.wipe, key = s.turn.toFixed(4) + wipe.toFixed(4) + s.warm.toFixed(3);
      if (key !== drawn) { drawn = key; cup.draw(s.turn, wipe, [1 + 0.02 * s.warm, 1 - 0.07 * s.warm, 1 - 0.2 * s.warm]); }
    };

    const build = () => {
      W = hold.clientWidth; H = hold.clientHeight; spot = places(W, H); base = Math.max(spot.hero.h, spot.print.h);
      el.style.setProperty("--cup", base + "px");
      Object.assign(s, spot.hero, { tilt: 5, turn: -0.12, wipe: 0, gap: 2.6, warm: 0, shade: 0 });
      const tl = gsap.timeline({ defaults: { ease: "power2.inOut" }, onUpdate: apply });
      const copy = (n: number, i: number, o: number) => {
        if (i >= 0) tl.fromTo(q(".pd-s" + n), { autoAlpha: 0, y: 48 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: "power2.out", immediateRender: true }, i);
        if (o >= 0) tl.to(q(".pd-s" + n), { autoAlpha: 0, y: -48, duration: 0.6, ease: "power2.in" }, o);
      };
      // 1 to 2: one full turn, coming closer; the sleeve arrives blank and takes its print
      copy(1, -1, 0.3); copy(2, 1.5, 3.8);
      tl.to(s, { ...spot.print, tilt: -4, duration: 2 }, 0.2).to(s, { turn: TAU + 0.1, duration: 2.3 }, 0.1)
        .fromTo(q(".pd-b2"), { opacity: 0 }, { opacity: 1, duration: 1.2, ease: "none" }, 0.6)
        .to(s, { wipe: 1, duration: 1.1, ease: "power1.inOut" }, 2.3).to(s, { turn: TAU - 0.06, duration: 1.5, ease: "none" }, 2.4)
      // 2 to 3: pull back until it's one of many
        .to(s, { ...spot.row, tilt: 0, duration: 1.9 }, 3.8).to(s, { turn: TAU, duration: 1.2 }, 3.9).to(s, { gap: 1.22, duration: 1.7, ease: "power2.out" }, 4.1).to(s, { shade: 1, duration: 0.8 }, 4.9)
        .fromTo(q(".pd-b3"), { opacity: 0 }, { opacity: 1, duration: 1.3, ease: "none" }, 4);
      copy(3, 4.9, 6.5);
      // 3 to 4: the others step aside and this one lands on the counter
      tl.to(s, { gap: 2.6, duration: 1.4, ease: "power2.in" }, 6.5).to(s, { ...spot.counter, duration: 1.7 }, 6.7).to(s, { warm: 1, duration: 1.1 }, 7)
        .fromTo(q(".pd-b4"), { opacity: 0 }, { opacity: 1, duration: 1.1, ease: "none" }, 6.9)
        .fromTo(q(".pd-b4 img"), { scale: 1.16 }, { scale: 1, duration: 2.6, ease: "power2.out" }, 6.8);
      copy(4, 7.8, -1);
      tl.to({}, { duration: 0.4 }, 9.4);
      const st = ScrollTrigger.create({ trigger: stage, start: "top top", end: () => "+=" + (stage.offsetHeight - hold.clientHeight * 2), scrub: 0.7, animation: tl,
        onUpdate: (x) => { const t = x.progress * tl.duration(); head?.classList.toggle("on-dark", t > 1.2); } });
      apply();
      return () => { st.kill(); tl.revert(); };
    };

    const head = document.querySelector<HTMLElement>(".ph");
    // the first closing panel is light, so the logo turns purple over it
    const over = ScrollTrigger.create({ trigger: q(".pd-brand"), start: "top 34px", end: "bottom 34px", onToggle: (x) => head?.classList.toggle("on-end", x.isActive) });
    let undo = build(), w0 = innerWidth, h0 = hold.clientHeight, t = 0;
    const resize = () => { clearTimeout(t); t = window.setTimeout(() => { if (innerWidth === w0 && hold.clientHeight === h0) return; w0 = innerWidth; h0 = hold.clientHeight; undo(); undo = build(); ScrollTrigger.refresh(); }, 150); };
    addEventListener("resize", resize);
    import("./real-cup").then((m) => m.mountRealCup(canvas, BLANK, SLEEVE)).then((c) => { if (gone) return c.dispose(); cup = c; drawn = ""; apply(); canvas.classList.add("on"); }).catch(console.error);
    return () => { gone = true; clearTimeout(t); removeEventListener("resize", resize); undo(); over.kill(); cup?.dispose(); canvas.classList.remove("on"); head?.classList.remove("on-dark", "on-end"); };
  }, [motion]);

  // the café clip plays while it's on screen
  React.useEffect(() => {
    const v = film.current; if (!v || !motion) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) void v.play().catch(() => {}); else v.pause(); }, { threshold: 0.25 });
    io.observe(v); return () => io.disconnect();
  }, [motion]);

  return (
    <main className={"pd" + (motion === false ? " still" : "")} ref={root}>
      <div className="pd-stage">
        <div className="pd-hold">
          <div className="pd-bg pd-b2" /><div className="pd-bg pd-b3" />
          <div className="pd-bg pd-b4"><img src="/proto/d-counter.webp" alt="" /></div>
          <div className="pd-cups" aria-hidden="true">
            {SIDE.map((x) => <div key={x} className="pd-cup pd-side"><i /><img src="/proto/d-cup-front.webp" alt="" /></div>)}
            <div className="pd-cup pd-main"><i /><img src="/proto/d-cup-front.webp" alt="" /><canvas ref={cv} /></div>
          </div>
          <section className="pd-s pd-s1"><h1><span>Be the startup </span><span>people talk about </span><span>over coffee.</span></h1><a className="pd-btn" href={BOOK}>Book a campaign</a></section>
          <section className="pd-s pd-s2"><h2><span>Your brand </span><span>on the sleeve.</span></h2></section>
          <section className="pd-s pd-s3"><h2>In the cafés you pick.</h2></section>
          <section className="pd-s pd-s4"><h2><span>Handed out </span><span>with the coffee.</span></h2></section>
        </div>
      </div>

      <div className="pd-ends">
        <section className="pd-end pd-brand"><img src="/proto/d-cup-front.webp" alt="" loading="lazy" /><div><h2><span>Get on </span><span>the cup.</span></h2><a className="pd-btn" href={BOOK}>Book a campaign</a></div></section>
        <section className="pd-end pd-cafe">
          <video ref={film} src={motion ? "/proto/d-cafe.mp4" : undefined} poster="/proto/d-cafe.webp" muted loop playsInline preload="none" aria-label="A barista sets a coffee with a Divvit sleeve on the counter" />
          <div><h2><span>Run a café? </span><span>Get paid.</span></h2><a className="pd-btn inv" href={CAFE}>Join Divvit</a></div>
        </section>
      </div>

      <footer className="pd-foot">
        <nav aria-label="Footer"><a href="/how-it-works">How it works</a><a href={marketplace("/signin")}>Sign in</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>
        <img src="/assets/divvit-wordmark-purple.png" alt="Divvit" width={1729} height={614} loading="lazy" />
      </footer>
    </main>
  );
}
