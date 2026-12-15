"use client";

/* A pinned scroll story for the prototypes. Like the hero: each scroll plays the
   next step, then rests. The scene is 3D and loads only when it's close; with
   reduced motion, Save-Data or no WebGL the steps stack as stills with the same
   words. Prototype code: delete with app/proto. */

import React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { SceneHandle } from "./three";

gsap.registerPlugin(ScrollTrigger);

export type Step = { key: string; still: string; alt: string; body: React.ReactNode };

export function Story<H extends SceneHandle>({ id, className = "", steps, mount, onReady, screens = 0.95 }: {
  id?: string; className?: string; steps: Step[]; mount: (canvas: HTMLCanvasElement) => Promise<H>; onReady?: (h: H) => void;
  /** scroll per step, in screens */
  screens?: number;
}) {
  const track = React.useRef<HTMLDivElement>(null), canvas = React.useRef<HTMLCanvasElement>(null);
  const [step, setStep] = React.useState(0);
  const [still, setStill] = React.useState(false);
  const ready = React.useRef(onReady);
  ready.current = onReady;

  React.useLayoutEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const check = () => setStill(reduce.matches || save);
    check();
    reduce.addEventListener("change", check);
    return () => reduce.removeEventListener("change", check);
  }, []);

  React.useEffect(() => {
    const el = track.current, cv = canvas.current;
    if (!el || !cv || still) return;
    let scene: H | undefined, gone = false, asked = false, near = false, raf = 0, now = 0;
    const pos = { t: 0 };
    let tween: gsap.core.Tween | undefined;

    const frame = (time: number) => {
      raf = 0;
      if (scene && near && scene.render(time)) wake();
    };
    const wake = () => { if (!raf && near && !gone) raf = requestAnimationFrame(frame); };
    const fit = () => { if (scene && cv.clientWidth) { scene.resize(cv.clientWidth, cv.clientHeight); wake(); } };
    const go = (next: number) => {
      if (next === now) return;
      now = next; setStep(next);
      const moving = !!tween?.isActive();
      tween?.kill();
      tween = gsap.to(pos, { t: next, duration: gsap.utils.clamp(0.7, 2, 1.5 * Math.abs(next - pos.t)), ease: moving ? "power2.out" : "power2.inOut", onUpdate: () => { scene?.setT(pos.t); wake(); } });
    };
    const at = (p: number) => Math.min(steps.length - 1, Math.floor(p * steps.length));
    const trigger = ScrollTrigger.create({ trigger: el, start: "top 66px", end: "bottom bottom", onUpdate: (s) => go(at(s.progress)) });
    // loaded part-way down: start there instead of playing up to it
    now = at(trigger.progress); pos.t = now; setStep(now);

    const io = new IntersectionObserver(([e]) => {
      near = e.isIntersecting;
      if (near && !asked) {
        asked = true;
        mount(cv).then((h) => {
          if (gone) { h.dispose(); return; }
          scene = h; h.setT(pos.t); fit(); ready.current?.(h); cv.classList.add("on");
          wake();
        }).catch((err) => { console.error(err); if (!gone) setStill(true); });
      }
      wake();
    }, { rootMargin: "60% 0px" });
    io.observe(el);
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    const poke = () => wake();
    el.addEventListener("proto:wake", poke);
    return () => { gone = true; io.disconnect(); ro.disconnect(); trigger.kill(); tween?.kill(); cancelAnimationFrame(raf); el.removeEventListener("proto:wake", poke); cv.classList.remove("on"); scene?.dispose(); };
  }, [still, mount, steps.length]);

  return (
    <section id={id} className={`st ${still ? "st-still" : ""} ${className}`}>
      <div className="st-track" ref={track} style={{ "--n": steps.length, "--screens": screens } as React.CSSProperties}>
        <div className="st-panel">
          <canvas key={still ? "s" : "m"} ref={canvas} className="st-canvas" aria-hidden="true" />
          {steps.map((s, i) => (
            <div key={s.key} className={`st-step st-${s.key}${still || i === step ? " on" : ""}`} inert={!still && i !== step}>
              <img className="st-img" src={s.still} alt={s.alt} loading="lazy" width={1260} height={900} />
              <div className="st-copy">{s.body}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
