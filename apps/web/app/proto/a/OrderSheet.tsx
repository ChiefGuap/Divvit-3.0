"use client";

/* A, section 2: pricing, printed on the same sheet. One line per café. Sleeve
   counts work; amounts stay blank until the real rates are settled. */

import React from "react";
import { BOOK } from "../_kit/Chrome";

const CAFES = [
  { name: "The café by campus", why: "Busy all day, students mostly", n: 800 },
  { name: "The corner spot downtown", why: "Mornings, office crowd", n: 700 },
  { name: "The one near the trail", why: "Weekends, dogs and strollers", n: 500 },
];
const fmt = (n: number) => n.toLocaleString("en-US");

export function OrderSheet() {
  const [ns, setNs] = React.useState(CAFES.map((c) => c.n));
  const total = ns.reduce((a, b) => a + b, 0);
  const set = (i: number, d: number) => setNs((x) => x.map((n, k) => (k === i ? Math.min(3000, Math.max(0, n + d)) : n)));
  const short = total < 500;

  return (
    <section className="pa-order" aria-labelledby="pa-order-h">
      <div className="pa-sheet">
        <svg className="pa-cut" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 100 Q500 -60 1000 100 V101 H0Z" />
          <path className="dash" d="M0 118 Q500 -40 1000 118" />
        </svg>
        <div className="pa-sheet-in">
          <div className="pa-order-head">
            <h2 id="pa-order-h">Priced by the café, totaled before you pay.</h2>
            <p>Every café gets its own line: where it is, how busy it is and how many sleeves it takes.</p>
          </div>
          <ul className="pa-lines">
            {CAFES.map((c, i) => (
              <li key={c.name}>
                <div><b>{c.name}</b><span>{c.why}</span></div>
                <div className="pa-step">
                  <button type="button" aria-label={`Fewer sleeves at ${c.name}`} disabled={ns[i] === 0} onClick={() => set(i, -100)}>−</button>
                  <output>{fmt(ns[i])}<small> sleeves</small></output>
                  <button type="button" aria-label={`More sleeves at ${c.name}`} disabled={ns[i] === 3000} onClick={() => set(i, 100)}>+</button>
                </div>
                <span className="pa-amt" aria-label="Amount not shown in this prototype">$<i /></span>
              </li>
            ))}
            <li className="pa-total">
              <div><b>Your campaign</b><span>{short ? "A campaign starts at 500 sleeves" : `Designed or checked, printed and delivered to ${ns.filter(Boolean).length} cafés`}</span></div>
              <output>{fmt(total)}<small> sleeves</small></output>
              <span className="pa-amt" aria-label="Total not shown in this prototype">$<i /></span>
            </li>
          </ul>
          <div className="pa-order-foot">
            <a className="pb lg" href={BOOK}>Book a campaign</a>
            <p>Example cafés. You choose real ones on the map and see every amount before you commit.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
