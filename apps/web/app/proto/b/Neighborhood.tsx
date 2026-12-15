"use client";

/* B: one paper neighborhood, two sections. First you plan a campaign on it (one
   cup = 100 sleeves, so the split across cafés is countable); then the camera
   follows a single cup from the counter to a shared table. */

import React from "react";
import { Story, type Step } from "../_kit/Story";
import type { Area, TownScene } from "./scene";

const mount = (c: HTMLCanvasElement) => import("./scene").then((m) => m.mountTown(c));
const AREAS: { id: Area; label: string }[] = [{ id: "campus", label: "By campus" }, { id: "downtown", label: "Downtown" }, { id: "beach", label: "Near the beach" }];
const fmt = (n: number) => n.toLocaleString("en-US");

export function Neighborhood() {
  const root = React.useRef<HTMLDivElement>(null), scene = React.useRef<TownScene | null>(null);
  const [area, setArea] = React.useState<Area>("downtown");
  const [cafes, setCafes] = React.useState(5);
  const [sleeves, setSleeves] = React.useState(5000);

  React.useEffect(() => {
    scene.current?.plan(area, cafes, sleeves);
    root.current?.querySelector(".st-track")?.dispatchEvent(new Event("proto:wake"));
  }, [area, cafes, sleeves]);

  const slider = (v: number, a: number, b: number) => ({ "--v": `${((v - a) / (b - a)) * 100}%` }) as React.CSSProperties;

  const steps: Step[] = [
    { key: "plan", still: "/proto/b-1.webp", alt: "A paper model of a neighborhood with lilac-sleeved cups standing at five cafés", body: (
      <>
        <h2>You pick the blocks. We handle the cardboard.</h2>
        <div className="pbk-plan">
          <fieldset><legend>Where</legend>
            {AREAS.map((a) => <label key={a.id}><input type="radio" name="area" checked={area === a.id} onChange={() => setArea(a.id)} /><span>{a.label}</span></label>)}
          </fieldset>
          <label className="pbk-range"><span>Cafés <b>{cafes}</b></span>
            <input type="range" min={3} max={8} value={cafes} style={slider(cafes, 3, 8)} onChange={(e) => setCafes(+e.target.value)} /></label>
          <label className="pbk-range"><span>Sleeves <b>{fmt(sleeves)}</b></span>
            <input type="range" min={1000} max={10000} step={100} value={sleeves} style={slider(sleeves, 1000, 10000)} onChange={(e) => setSleeves(+e.target.value)} /></label>
          <p>Each cup on the map is 100 sleeves. That&apos;s about {fmt(Math.round(sleeves / cafes / 10) * 10)} at each café.</p>
        </div>
      </>
    ) },
    { key: "counter", still: "/proto/b-2.webp", alt: "One cup on a café counter", body: (<><h2>Now follow one cup.</h2><p>A barista slips your sleeve on and hands it over. That&apos;s the first person to read it.</p></>) },
    { key: "walk", still: "/proto/b-3.webp", alt: "The cup out on the sidewalk among people", body: (<><h2>It goes for a walk.</h2><p>Down the sidewalk and over the crosswalk, at chest height the whole way.</p></>) },
    { key: "desk", still: "/proto/b-4.webp", alt: "The cup on an office desk beside a laptop", body: (<><h2>It sits through the standup.</h2><p>Next to a laptop, label out, for as long as the coffee lasts.</p></>) },
    { key: "table", still: "/proto/b-5.webp", alt: "The cup in the middle of a table with four people around it", body: (<><h2>Then someone asks about it.</h2><p>We plan on about 4 people seeing each sleeve.<small>That&apos;s an estimate we use for planning, not a measurement. Scans are counted.</small></p></>) },
  ];

  return <div ref={root}><Story id="blocks" className="pbk" steps={steps} mount={mount} onReady={(h) => { scene.current = h; h.plan(area, cafes, sleeves); }} /></div>;
}
