"use client";

/* A, section 1: the sleeve lets go of the cup, opens flat, takes your name, and
   wraps back on. The 3D shows how much space a startup is buying. */

import React from "react";
import { BOOK } from "../_kit/Chrome";
import { Story, type Step } from "../_kit/Story";
import type { SleeveScene } from "./scene";

const mount = (c: HTMLCanvasElement) => import("./scene").then((m) => m.mountSleeve(c));

export function FlatSleeve() {
  const scene = React.useRef<SleeveScene | null>(null);
  const root = React.useRef<HTMLDivElement>(null);
  const [name, setName] = React.useState("");
  const [line, setLine] = React.useState("");

  React.useEffect(() => {
    if (!name && !line) { scene.current?.reset(); } else scene.current?.print(name || "Your startup", line || "Your one-liner goes here.");
    root.current?.querySelector(".st-track")?.dispatchEvent(new Event("proto:wake"));
  }, [name, line]);

  const steps: Step[] = [
    { key: "cup", still: "/proto/a-1.webp", alt: "A coffee cup in a lilac Divvit sleeve", body: (
      <>
        <h2>This is the whole ad.</h2>
        <p>A name, a line and a code, printed on the one thing people hold for the length of a coffee.</p>
      </>
    ) },
    { key: "flat", still: "/proto/a-2.webp", alt: "The same sleeve opened flat: a wide printed arc", body: (
      <>
        <h2>Now put your name on it.</h2>
        <div className="pa-form">
          <label>Startup<input value={name} maxLength={22} placeholder="Your startup" autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
          <label>One-liner<input value={line} maxLength={60} placeholder="What you do, in a breath" autoComplete="off" onChange={(e) => setLine(e.target.value)} /></label>
        </div>
      </>
    ) },
    { key: "back", still: "/proto/a-3.webp", alt: "The sleeve wrapped back on the cup, seen close", body: (
      <>
        <h2>You can&apos;t scroll past a cup.</h2>
        <p>It gets carried down the block, set on a desk and left on the table through the meeting.</p>
        <a className="pb lg inv" href={BOOK}>Book a campaign</a>
      </>
    ) },
  ];

  return <div ref={root}><Story id="sleeve" className="pa-story" steps={steps} mount={mount} onReady={(h) => { scene.current = h; if (name || line) h.print(name || "Your startup", line); }} /></div>;
}
