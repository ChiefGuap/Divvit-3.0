/* Header, closing call and the A/B/C switcher shared by the prototypes. */

import Link from "next/link";
import { marketplace } from "@/lib/urls";

export const BOOK = marketplace("/start/startup");
const ALL = [["a", "The Flat Sleeve"], ["b", "Ten Blocks"], ["c", "The Counter"]] as const;

export function ProtoHeader() {
  return (
    <header className="ph">
      <Link href="/" aria-label="Divvit, current homepage"><img src="/assets/divvit-wordmark-purple.png" alt="Divvit" width={104} height={34} /></Link>
      <nav><a className="ph-in" href={marketplace("/signin")}>Sign in</a><a className="pb" href={BOOK}>Book a campaign</a></nav>
    </header>
  );
}

export function Switcher({ current }: { current: "a" | "b" | "c" }) {
  return (
    <nav className="ps" aria-label="Compare prototypes">
      {ALL.map(([k, name]) => <a key={k} href={`/proto/${k}`} aria-current={k === current ? "page" : undefined}><b>{k.toUpperCase()}</b><span>{name}</span></a>)}
    </nav>
  );
}

export function Close() {
  return (
    <footer className="pc">
      <h2>Get on the cup.</h2>
      <a className="pb lg" href={BOOK}>Book a campaign</a>
      <p>Run a café? <a href={marketplace("/start/cafe")}>Get paid for the cups you already serve.</a></p>
    </footer>
  );
}
