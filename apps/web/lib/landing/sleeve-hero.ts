/* Plays the homepage hero rendered by <SleeveHero/> section by section: the hero sticks while its track scrolls past, and each scroll plays
   the next stretch of the clip at normal speed, then rests on a still with its
   caption. Scrolling back plays the stretch in reverse.

   The clip is an image sequence drawn on a <canvas> (smoother to run backwards
   than a <video>, especially on iPhones). One paused GSAP timeline, measured in
   clip seconds, holds the frames, the captions and the example numbers; scroll
   only decides which rest point it plays to. The page itself scrolls natively
   and settles on the nearest section, which can't be seen because the panel is
   stuck in place.

   Frames: the first few load straight away; the rest wait for the page to be
   idle or the first scroll, and arrive spread across the clip.

   Reduced motion or Save-Data: nothing plays; the poster shows with every
   caption and the numbers (.sv-static). Returns a cleanup. */

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Beat } from "@/components/landing/SleeveHero";

gsap.registerPlugin(ScrollTrigger);

const FPS = 24;
/** Phones and upright tablets get the stacked layout (matches sleeve-hero.css). */
const PHONE = "(max-width: 900px)";
/** Frames fetched before anything else: enough to start the first section. */
const EAGER = 10;
/** From this frame the cup is lifted quickly; blending two frames there shows a
    double image, so the footage plays as shot. */
const LIFT = 132;
/** How far into a section's scroll (0-1) the next one starts playing. */
const TRIP = 0.06;

/** A frame set: desktop frames are the 16:9 shot, phone frames a centre square. */
type FrameSet = { dir: string; count: number };
const DESKTOP: FrameSet = { dir: "/video/sleeve/d", count: 145 };
const MOBILE: FrameSet = { dir: "/video/sleeve/m", count: 145 };
const frameUrl = (set: FrameSet, i: number) => `${set.dir}/${String(i + 1).padStart(3, "0")}.webp`;

/** `clipStart` is the clip second that frame 1 was taken from; `beats[].rest` and
    `metricsRest` are the clip seconds each section comes to rest on. */
export function mountSleeveHero(root: HTMLElement, beats: Beat[], metricsRest: number, clipStart: number) {
  const q = <T extends Element>(k: string) => Array.from(root.querySelectorAll<T>(`[data-sv="${k}"]`));
  const track = q<HTMLElement>("track")[0];
  const media = q<HTMLElement>("media")[0];
  const still = q<HTMLImageElement>("still")[0];
  const canvas = q<HTMLCanvasElement>("canvas")[0];
  const hint = q<HTMLElement>("hint")[0];
  const cards = q<HTMLElement>("callout"), inner = q<HTMLElement>("card");
  const metrics = q<HTMLElement>("metric"), box = q<HTMLElement>("metrics-box")[0];
  if (!track || !media || !canvas || !still) return () => {};

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const phoneMq = matchMedia(PHONE);
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  const isStatic = () => root.classList.contains("sv-static");

  /** Where each section rests, in timeline seconds. 0 is the opening shot. */
  const rests = [0, ...beats.map((b) => b.rest - clipStart), metricsRest - clipStart];
  const sections = rests.length - 1;

  /* ---------- frames */
  let set = phoneMq.matches ? MOBILE : DESKTOP;
  let frames: HTMLImageElement[] = [];
  let current = -1, want = 0, cancelled = false;
  const ctx = canvas.getContext("2d");

  const ready = (img?: HTMLImageElement) => !!img && img.complete && img.naturalWidth > 0;
  const nearest = (i: number) => {
    for (let d = 0; d < frames.length; d++) {
      if (ready(frames[i - d])) return i - d;
      if (ready(frames[i + d])) return i + d;
    }
    return -1;
  };
  const paint = (img: HTMLImageElement, alpha: number) => {
    const W = canvas.width, H = canvas.height, s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    ctx!.globalAlpha = alpha;
    ctx!.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  };
  /* draw position f (a fractional frame index): the frame below it, with the next
     one blended over around the halfway point, so 24fps footage glides on a 60Hz+
     screen without lettering showing double for longer than a blink */
  const draw = (f: number) => {
    want = f;
    if (!ctx || !frames.length) return;
    const near = Math.round(f), g = Math.abs(f - near) < 0.01 ? near : f;
    const lo = Math.floor(g), t = gsap.utils.clamp(0, 1, (g - lo - 0.25) * 2);
    const a = ready(frames[lo]) ? lo : nearest(lo);
    if (a < 0) return;
    const b = a === lo && lo < LIFT && t > 0.02 && ready(frames[lo + 1]) ? lo + 1 : -1;
    const key = b < 0 ? a : a + Math.round(t * 16) / 16;
    if (key === current) return;
    current = key;
    paint(frames[a], 1);
    if (b >= 0) paint(frames[b], t);
    ctx.globalAlpha = 1;
    canvas.classList.add("on");
  };
  const sizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    current = -1;
    draw(want);
  };

  /** Fetch the given frames in order, a few at a time. */
  const fetchFrames = (order: number[]) => {
    const mine = set, list = frames;
    let next = 0;
    const pump = () => {
      if (cancelled || list !== frames || next >= order.length) return;
      const i = order[next++], img = list[i];
      img.decoding = "async";
      img.onload = img.onerror = () => {
        // redraw if this frame is closer to the wanted one than what's showing
        if (list === frames && (current < 0 || Math.abs(i - want) < Math.abs(current - want))) { current = -1; draw(want); }
        pump();
      };
      img.src = frameUrl(mine, i);
    };
    for (let n = 0; n < 6; n++) pump();
  };

  let restAsked = false, idleId = 0;
  /** Everything after the first few: the rest points, then every 8th frame, 4th,
      2nd, and the gaps, so a fast scroll always has a frame close by. */
  const loadRest = () => {
    if (restAsked || cancelled) return;
    restAsked = true;
    stopWaiting();
    const order = new Set<number>(rests.map((r) => Math.round(r * FPS)));
    for (const step of [8, 4, 2, 1]) for (let i = 0; i < set.count; i += step) order.add(i);
    fetchFrames([...order].filter((i) => i >= EAGER && i < set.count));
  };
  const whenIdle = () => {
    if ("requestIdleCallback" in window) idleId = window.requestIdleCallback(loadRest, { timeout: 2500 });
    else idleId = globalThis.setTimeout(loadRest, 600) as unknown as number;
  };
  const stopWaiting = () => {
    window.removeEventListener("load", whenIdle);
    window.removeEventListener("scroll", loadRest);
    if (!idleId) return;
    if ("cancelIdleCallback" in window) window.cancelIdleCallback(idleId);
    else globalThis.clearTimeout(idleId);
    idleId = 0;
  };
  const load = () => {
    frames = Array.from({ length: set.count }, () => new Image());
    fetchFrames(Array.from({ length: EAGER }, (_, i) => i));
    if (restAsked) { restAsked = false; loadRest(); return; }
    window.addEventListener("scroll", loadRest, { passive: true, once: true });
    if (document.readyState === "complete") whenIdle();
    else window.addEventListener("load", whenIdle, { once: true });
  };

  /* ---------- the story */
  let tl: gsap.core.Timeline | undefined;
  let trigger: ScrollTrigger | undefined;
  let playing: gsap.core.Tween | undefined;
  let section = 0;
  const ro = new ResizeObserver(() => { if (!isStatic()) sizeCanvas(); });

  /** Play to a section's rest point: normal speed for one section; quicker when
      a second scroll lands mid-section or several sections are skipped. */
  const playTo = (next: number) => {
    if (!tl || next === section) return;
    section = next;
    const busy = !!playing?.isActive();
    const distance = Math.abs(rests[next] - tl.time());
    playing?.kill();
    playing = tl.tweenTo(rests[next], {
      duration: gsap.utils.clamp(0.45, 2, busy ? distance / 1.8 : distance),
      // from a standstill ease in and out; already moving, carry on and settle
      ease: busy ? "sine.out" : "sine.inOut",
    });
  };

  /** The section a scroll position belongs to. A small push in either direction
      is enough to move on, the same way the snap below settles. */
  const sectionAt = (progress: number, direction: number) => {
    const at = progress * sections;
    return gsap.utils.clamp(0, sections, direction >= 0 ? Math.ceil(at - TRIP) : Math.floor(at + TRIP));
  };

  const goStatic = () => {
    cancelled = true;
    stopWaiting();
    playing?.kill(); trigger?.kill(); tl?.kill();
    tl = trigger = playing = undefined;
    gsap.set([box, ...cards, ...inner, ...metrics, hint].filter(Boolean),
      { clearProps: "opacity,visibility,transform,filter" });
    root.classList.add("sv-static");
    // static is laid out for the poster (one clean sleeve); with motion allowed the <picture> would show frame 1
    if (still.dataset.poster && !reduce.matches) {
      still.closest("picture")?.querySelectorAll("source").forEach((el) => el.remove());
      still.src = still.dataset.poster;
    }
  };

  const build = () => {
    const proxy = { f: 0 };
    const end = rests[sections];
    // captions and numbers fade with opacity only (not visibility), so screen readers still get every line
    gsap.set(cards, { opacity: 0 });
    gsap.set(box, { opacity: 0 });
    gsap.set(metrics, { opacity: 0, y: 8 });

    tl = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });
    tl.to(proxy, { f: Math.min(end * FPS, set.count - 1), duration: end, ease: "none", onUpdate: () => draw(proxy.f) }, 0);
    if (hint) tl.to(hint, { autoAlpha: 0, duration: 0.3, ease: "power1.out" }, 0);
    // a caption drifts up out of a soft blur as its section comes to rest, and leaves as the next one starts
    beats.forEach((_, i) => {
      const rest = rests[i + 1], card = cards[i], body = inner[i];
      tl!
        .fromTo(card, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.out" }, rest - 0.45)
        .fromTo(body, { y: 14, filter: "blur(6px)" }, { y: 0, filter: "blur(0px)", duration: 0.45 }, rest - 0.45)
        .to(card, { opacity: 0, duration: 0.22, ease: "power1.in" }, rest + 0.01)
        .to(body, { y: -10, filter: "blur(4px)", duration: 0.22, ease: "power1.in" }, rest + 0.01);
    });
    tl.to(box, { opacity: 1, duration: 0.2, ease: "power2.out" }, end - 0.75)
      .to(metrics, { opacity: 1, y: 0, duration: 0.3, stagger: 0.12 }, end - 0.7);

    trigger = ScrollTrigger.create({
      trigger: track,
      // the panel sticks 66px down (under the header), which is where the track starts at the top of the page
      start: "top 66px", end: "bottom bottom",
      snap: { snapTo: 1 / sections, directional: true, inertia: false, delay: 0.08, duration: { min: 0.2, max: 0.5 }, ease: "power1.inOut" },
      onUpdate: (self) => playTo(sectionAt(self.progress, self.direction)),
    });
    // loaded part-way down (a refresh, the back button): start on that section, don't play up to it
    ScrollTrigger.refresh();
    const here = Math.round(trigger.progress * sections);
    playing?.kill();
    section = here;
    tl.time(rests[here]);
  };

  const onReduce = () => { if (reduce.matches) goStatic(); };
  // phone ↔ desktop: switch frame sets
  const onPhone = () => {
    if (isStatic()) return;
    set = phoneMq.matches ? MOBILE : DESKTOP;
    current = -1;
    load();
  };

  if (reduce.matches || saveData) {
    goStatic();
  } else {
    load();
    build();
    sizeCanvas();
    if (section > 0) loadRest();
    reduce.addEventListener("change", onReduce);
    phoneMq.addEventListener("change", onPhone);
  }
  ro.observe(media);

  return () => {
    cancelled = true;
    stopWaiting();
    ro.disconnect();
    reduce.removeEventListener("change", onReduce);
    phoneMq.removeEventListener("change", onPhone);
    playing?.kill();
    trigger?.kill();
    tl?.kill();
  };
}
