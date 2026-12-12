"use client";

/* "How it works" for startups: what happens from picking cafés to sleeves on cups.
   Opens by itself on a startup's first visit to their home, then from its button. */

import { Modal } from "./Modal";

const STEPS = [
  { t: "Pick your cafés", d: "Browse cafés on the map. Each card shows how busy the café is and how many sleeves it can still take this month." },
  { t: "Set your goal and sleeves", d: "Choose brand awareness or more engagement, then how many sleeves in total, from 500 to 10,000. Split them across your cafés however you like." },
  { t: "Add your sleeve design", d: "Upload your own artwork, which we recommend, or use the sleeve we make from your profile." },
  { t: "We review it with you", d: "Someone from the Divvit team reaches out within 24 hours to set your start date and confirm the price. Then you pay on your dashboard." },
  { t: "Your sleeves go out", d: "We print and ship the sleeves, cafés put them on their cups, and you follow the QR code scans in a live report." },
];

export function HowItWorks({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="How Divvit works" sub="Your brand on the coffee sleeves at cafés near your customers." wide>
      <ol className="how-steps">
        {STEPS.map((s, k) => (
          <li key={s.t}>
            <span className="n">{k + 1}</span>
            <span><b>{s.t}</b><small>{s.d}</small></span>
          </li>
        ))}
      </ol>
      <div className="mp-modal-acts"><button type="button" className="mp-btn primary" onClick={onClose}>Got it</button></div>
    </Modal>
  );
}
