"use client";

/* C: one long counter, two sections. What a sleeve is (a line of cups, one turns
   to you), then what happens between booking and a customer holding it. */

import React from "react";
import { BOOK } from "../_kit/Chrome";
import { Story, type Step } from "../_kit/Story";

const mount = (c: HTMLCanvasElement) => import("./scene").then((m) => m.mountCounter(c));

const steps: Step[] = [
  { key: "line", still: "/proto/c-1.webp", alt: "Five cups on a wooden café counter, each in a different sleeve", body: (<><h2>Cups leave here all day.</h2><p>Each one is in somebody&apos;s hand for the length of a coffee. Example brands shown.</p></>) },
  { key: "turn", still: "/proto/c-2.webp", alt: "The lilac cup turned to face you", body: (<><h2>This one could be yours.</h2><p>A name, a line and a code. That&apos;s the whole ad, and somebody is holding it.</p></>) },
  { key: "order", still: "/proto/c-3.webp", alt: "An order slip printing on the counter", body: (<><h2>You put in the order.</h2><p>Pick your cafés and sleeve count, then upload a design or build one. Our team checks it and confirms the price before you pay.</p></>) },
  { key: "packs", still: "/proto/c-4.webp", alt: "Banded packs of flat lilac sleeves", body: (<><h2>We handle the cardboard.</h2><p>Your sleeves get printed, packed flat and delivered to every café on the list.</p></>) },
  { key: "pour", still: "/proto/c-5.webp", alt: "A cup dropping into a lilac sleeve", body: (<><h2>Then it&apos;s just a coffee.</h2><p>The café serves it like any other. You watch the scans come in.</p><a className="pb lg" href={BOOK}>Book a campaign</a></>) },
];

export function Counter() {
  return <Story id="counter" className="pcn" steps={steps} mount={mount} />;
}
