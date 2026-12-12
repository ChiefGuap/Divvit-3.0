"use client";

/* "Suggest neighborhoods": a button that asks /api/suggest-areas where the startup's
   customers buy coffee (from its description) and shows three picks in a pop-up.
   One click adds a pick to the map. */

import React from "react";
import { Icon } from "./icons";
import { Modal } from "../Modal";
import type { Suggestion } from "@/lib/marketplace/audiences";
import type { Area } from "@/lib/marketplace/network";
import type { Cafe } from "@/lib/marketplace/types";

const PICKS = 3;

/** the cafés of one neighborhood, as a map area */
export function hoodArea(cafes: Cafe[], city: string, neighborhood: string): Area | null {
  const pts = cafes.filter((c) => c.city === city && c.neighborhood === neighborhood);
  if (!pts.length) return null;
  const pad = 0.006;
  const lng = pts.map((c) => c.lng), lat = pts.map((c) => c.lat);
  return {
    id: `hood:${city}|${neighborhood}`, label: `${neighborhood}, ${city}`,
    bbox: [Math.min(...lng) - pad, Math.min(...lat) - pad, Math.max(...lng) + pad, Math.max(...lat) + pad],
  };
}

export function AreaSuggestions({ name, description, cafes, areas, onAdd }: {
  name: string; description: string; cafes: Cafe[]; areas: Area[]; onAdd: (a: Area) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState(description);
  const [editing, setEditing] = React.useState(false);
  const [state, setState] = React.useState<{ source: string; suggestions: Suggestion[] } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  const run = React.useCallback(async (desc?: string) => {
    setBusy(true); setFailed(false); setState(null);
    try {
      const r = await fetch("/api/suggest-areas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(desc === undefined ? {} : { description: desc }) });
      if (r.ok) setState(await r.json()); else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, []);
  const show = () => { setOpen(true); if (!state && !busy) run(editing ? text : undefined); };

  const added = new Set(areas.map((a) => a.id));
  const picks = state?.suggestions.slice(0, PICKS) ?? [];
  return (
    <>
      <button type="button" className="mp-btn suggest-btn" onClick={show}><Icon name="pin" size={16} /> Suggest neighborhoods</button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Where ${name} should run`}
        sub="Three neighborhoods where your customers are likely to buy coffee, based on your description.">
        <ul className="lib" aria-busy={busy}>
          {busy && Array.from({ length: PICKS }, (_, i) => <li key={i} className="lib-row skeleton" />)}
          {failed && <li className="mp-note">We couldn&apos;t get suggestions right now. Try again in a moment.</li>}
          {state && picks.length === 0 && <li className="mp-note">No neighborhoods match yet. Pick one on the map instead.</li>}
          {picks.map((s) => {
            const area = hoodArea(cafes, s.city, s.neighborhood);
            const on = area ? added.has(area.id) : false;
            return (
              <li key={s.id} className={`lib-row${on ? " on" : ""}`}>
                <span className="orb"><Icon name={on ? "check" : "pin"} size={17} /></span>
                <span className="t">
                  <b>{s.neighborhood}<em> · {s.city} · {s.cafes} {s.cafes === 1 ? "café" : "cafés"}</em></b>
                  <small>{s.audience}. {s.reason}</small>
                </span>
                <button type="button" className="mp-btn sm" disabled={!area || on} onClick={() => area && onAdd(area)}>
                  {on ? "Added" : "Add to map"}
                </button>
              </li>
            );
          })}
        </ul>
        {editing ? (
          <form className="lib-edit" onSubmit={(e) => { e.preventDefault(); setEditing(false); run(text); }}>
            <textarea className="mp-input" rows={2} maxLength={600} value={text} onChange={(e) => setText(e.target.value)}
              placeholder="Who are you trying to reach? For example: college students who study in cafés" aria-label="Who you're trying to reach" />
            <div className="btns">
              <button className="mp-btn" type="button" onClick={() => setEditing(false)}>Cancel</button>
              <button className="mp-btn primary" type="submit" disabled={busy || text.trim().length < 3}>Suggest again</button>
            </div>
          </form>
        ) : (
          <div className="mp-modal-acts split">
            <button type="button" className="mp-link" onClick={() => setEditing(true)}>Change who you&apos;re trying to reach</button>
            <button type="button" className="mp-btn primary" onClick={() => setOpen(false)}>Done</button>
          </div>
        )}
      </Modal>
    </>
  );
}
