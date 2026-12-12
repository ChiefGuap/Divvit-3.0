/* The rules for a new campaign: a goal that sets where the total starts, 500 to
   10,000 sleeves in all, split across cafés in steps of 50, at least 100 at each
   and never more than a café can still take. The database checks the same
   (mp_quote_split / mp_submit_campaign_split). */

import { availableSleeves } from "./cafe-facts";
import { num } from "./format";
import type { Area } from "./network";
import type { Cafe } from "./types";

export type Goal = "awareness" | "engagement";
export const GOALS: { id: Goal; label: string; hint: string; start: number }[] = [
  { id: "awareness", label: "Brand awareness", hint: "Put your name in front of as many coffee drinkers as you can.", start: 5000 },
  { id: "engagement", label: "More engagement", hint: "Get people to scan your QR code, visit and sign up.", start: 3000 },
];
export const goalLabel = (g: string | null | undefined) => GOALS.find((x) => x.id === g)?.label ?? null;

export const MIN_TOTAL = 500;
export const MAX_TOTAL = 10000;
export const TOTAL_STEP = 100;
export const SPLIT_STEP = 50;
export const MIN_PER_CAFE = 100;
/** when we pick the cafés, about this many sleeves go to each */
const TARGET_PER_CAFE = 1000;

type Fit = Pick<Cafe, "id" | "name" | "weekly_cups" | "sleeves_per_month" | "available_sleeves">;

/** what a café can take, rounded down to the split step */
export const roomAt = (c: Pick<Cafe, "sleeves_per_month" | "available_sleeves">) => Math.floor(availableSleeves(c) / SPLIT_STEP) * SPLIT_STEP;
export const canTake = (c: Pick<Cafe, "sleeves_per_month" | "available_sleeves">) => roomAt(c) >= MIN_PER_CAFE;
export const snap = (v: number) => Math.round(v / SPLIT_STEP) * SPLIT_STEP;

/** An even split in steps of 50, never more than a café can take; what doesn't fit comes back as `left`. */
export function evenSplit(total: number, cafes: Fit[]) {
  const open = cafes.filter(canTake);
  const split: Record<string, number> = {};
  let left = total;
  // the cafés with the least room go first, so the others share what they couldn't take
  [...open].sort((a, b) => roomAt(a) - roomAt(b)).forEach((c, k, all) => {
    const share = Math.floor(left / (all.length - k) / SPLIT_STEP) * SPLIT_STEP;
    split[c.id] = Math.min(roomAt(c), Math.max(0, share));
    left -= split[c.id];
  });
  // rounding leftovers, 50 at a time, busiest café first
  const busiest = [...open].sort((a, b) => b.weekly_cups - a.weekly_cups);
  for (let guard = 0; left >= SPLIT_STEP && guard < 2000; guard++) {
    const c = busiest.find((x) => split[x.id] + SPLIT_STEP <= roomAt(x));
    if (!c) break;
    split[c.id] += SPLIT_STEP;
    left -= SPLIT_STEP;
  }
  return { split, left };
}

/** Our pick when they haven't chosen cafés: the busiest that have room, about 1,000 sleeves each. */
export function pickCafes(total: number, eligible: Fit[]) {
  const open = eligible.filter(canTake);
  const want = Math.max(1, Math.min(Math.ceil(total / TARGET_PER_CAFE), Math.floor(total / MIN_PER_CAFE)));
  const picked = open.slice(0, want);
  let room = picked.reduce((s, c) => s + roomAt(c), 0);
  for (const c of open.slice(want)) {
    if (room >= total || picked.length >= Math.floor(total / MIN_PER_CAFE)) break;
    picked.push(c);
    room += roomAt(c);
  }
  return picked.map((c) => c.id);
}

/** What's wrong with a split, in plain words; null when it's ready to price. `more`: adding a café would fix it. */
export function splitProblem(total: number, cafes: Fit[], split: Record<string, number>): { text: string; more?: boolean } | null {
  if (!cafes.length) return { text: "Pick at least one café.", more: true };
  const most = Math.floor(total / MIN_PER_CAFE);
  if (cafes.length > most) return { text: `With ${num(total)} sleeves you can use up to ${most} cafés, at least ${MIN_PER_CAFE} each. Remove a café or raise your total.` };
  const room = cafes.reduce((s, c) => s + roomAt(c), 0);
  if (room < total) return { text: `These cafés can take ${num(room)} sleeves right now, ${num(total - room)} short of your ${num(total)}. Add a café or lower your total.`, more: true };
  const low = cafes.find((c) => (split[c.id] ?? 0) < MIN_PER_CAFE);
  if (low) return { text: `${low.name} needs at least ${MIN_PER_CAFE} sleeves.` };
  const over = cafes.find((c) => (split[c.id] ?? 0) > roomAt(c));
  if (over) return { text: `${over.name} can take ${num(roomAt(over))} sleeves right now.` };
  const odd = cafes.find((c) => (split[c.id] ?? 0) % SPLIT_STEP !== 0);
  if (odd) return { text: `Use steps of ${SPLIT_STEP} at ${odd.name}.` };
  const placed = cafes.reduce((s, c) => s + (split[c.id] ?? 0), 0);
  if (placed < total) return { text: `${num(total - placed)} sleeves left to place.` };
  if (placed > total) return { text: `That's ${num(placed - total)} more than your ${num(total)}. Take some off a café.` };
  return null;
}

/** one tight map area per neighborhood, so cafés in two cities don't become one box across the country */
export function areasOf(cafes: Pick<Cafe, "lat" | "lng" | "city" | "neighborhood">[]): Area[] {
  const pad = 0.004, groups = new Map<string, typeof cafes>();
  cafes.forEach((c) => { const k = `${c.neighborhood || c.city}, ${c.city}`; groups.set(k, [...(groups.get(k) ?? []), c]); });
  return [...groups].map(([label, cs]) => {
    const lng = cs.map((c) => c.lng), lat = cs.map((c) => c.lat);
    return { id: `picked:${label}`, label, bbox: [Math.min(...lng) - pad, Math.min(...lat) - pad, Math.max(...lng) + pad, Math.max(...lat) + pad] };
  });
}

/** "Williamsburg, Lower East Side +2" from the cafés' neighborhoods */
export function placesOf(cafes: Pick<Cafe, "city" | "neighborhood">[]) {
  const names = [...new Set(cafes.map((c) => c.neighborhood || c.city))];
  return names.slice(0, 2).join(", ") + (names.length > 2 ? ` +${names.length - 2}` : "");
}
