"use client";

/* New campaign: two questions, then the cafés and the sleeve.
     goal → total sleeves → split across cafés → sleeve design → review
   The goal sets where the total starts (500 to 10,000 sleeves). Cafés picked on the home page
   come along; otherwise we pick the busiest in the startup's areas. Sleeves are split evenly in
   steps of 50 and the startup can move them between cafés. No dates here: the Divvit team sets
   the start date when it reviews the campaign. Prices come from the database (mp_quote_split). */

import Link from "next/link";
import { useRouter } from "next/navigation";
import React from "react";
import { useMp } from "./session";
import { forgetNetwork, useNetwork } from "./useNetwork";
import { AreaPicker, Choices, FlowBar, Question, useSteps } from "./flow";
import { Art, CheckIcon } from "./art";
import { Icon } from "./dashboard/icons";
import { CupMockup } from "./CupMockup";
import { downloadTemplate, newScanCode, renderSleeve, sleeveBase, type Brand, type SleeveChoice } from "@/lib/marketplace/design";
import { eligibleCafes, type Area } from "@/lib/marketplace/network";
import { SLEEVE_H, SLEEVE_STOCKS, SLEEVE_W } from "@/lib/cup/textures";
import { money, num, plural } from "@/lib/marketplace/format";
import { ROI_ASSUMPTIONS } from "@/lib/marketplace/roi";
import type { Cafe, Quote } from "@/lib/marketplace/types";
import { campaignDraftKey } from "@/lib/marketplace/drafts";
import {
  areasOf, canTake, evenSplit, GOALS, goalLabel, MAX_TOTAL, MIN_PER_CAFE, MIN_TOTAL, pickCafes, placesOf, roomAt, snap,
  splitProblem, SPLIT_STEP, TOTAL_STEP, type Goal,
} from "@/lib/marketplace/campaign-plan";
import { site, SITE_URL } from "@/lib/urls";

type Startup = Brand & { id: string; category: string; areas: Area[] };
const STEPS = ["goal", "total", "cafes", "sleeve", "review"] as const;
/** "Save & exit" keeps the answers on this device until the campaign is sent */
type Draft = {
  v: 2; i: number; goal: Goal | null; total: number;
  /** the campaign's cafés; handPicked: chosen on the home page or changed here (otherwise ours, following the total) */
  cafeIds: string[] | null; handPicked: boolean; split?: Record<string, number>; stock?: string;
  /** areas added while picking cafés */
  areas?: Area[]; fromHome?: boolean;
};
const PER = ROI_ASSUMPTIONS.impressionsPerSleeve;
const sameIds = (a: string[] | null, b: string[]) => Boolean(a) && a!.length === b.length && a!.every((x, k) => x === b[k]);

export function NewCampaign() {
  const { supabase, user, profile, loading } = useMp();
  const router = useRouter();
  const cafes = useNetwork();
  const [startup, setStartup] = React.useState<Startup | null>(null);
  const steps = useSteps(STEPS.length);
  const i = steps.i;
  const [goal, setGoal] = React.useState<Goal | null>(null);
  const [total, setTotal] = React.useState(GOALS[1].start);
  const [ids, setIds] = React.useState<string[] | null>(null);
  const [handPicked, setHandPicked] = React.useState(false);
  const [fromHome, setFromHome] = React.useState(false);
  const [split, setSplit] = React.useState<Record<string, number>>({});
  const [areas, setAreas] = React.useState<Area[]>([]);
  const [areasChanged, setAreasChanged] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const [where, setWhere] = React.useState(false);
  const [shown, setShown] = React.useState(10);
  const [choice, setChoice] = React.useState<SleeveChoice>({ stock: "kraft", upload: null });
  const [design, setDesign] = React.useState<HTMLCanvasElement | null>(null);
  // the sleeve's QR link, divvit.app/s/<code>: scans are counted for the campaign report. Only on a
  // real (https) site address; a sleeve made in local dev links straight to the website instead
  const [scanCode] = React.useState(newScanCode);
  const scanUrl = SITE_URL.startsWith("https://") ? site(`/s/${scanCode}`) : undefined;
  const [quote, setQuote] = React.useState<Quote | null>(null);
  const [quoteErr, setQuoteErr] = React.useState<string | null>(null);
  const [showLines, setShowLines] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const [restored, setRestored] = React.useState(false);
  const upload = React.useRef<HTMLInputElement>(null);
  const next = () => { setError(null); steps.next(); };
  const back = () => { setError(null); steps.back(); };

  // the saved profile drives everything
  React.useEffect(() => {
    if (loading) return;
    if (!user) { router.replace("/signin?next=/campaigns/new"); return; }
    if (profile?.role === "cafe") { router.replace("/cafes/inbox"); return; }
    supabase.from("mp_startups").select("id,name,description,website,logo_url,category,areas").eq("owner_id", user.id).order("created_at").limit(1).maybeSingle()
      .then(({ data }) => {
        if (!data) { router.replace("/start/startup"); return; }
        setStartup(data as Startup);
        let a = (data.areas as Area[]) ?? [];
        try {
          const raw = localStorage.getItem(campaignDraftKey(user.id));
          const dr = raw ? (JSON.parse(raw) as Draft) : null;
          if (dr && dr.v === 2) {
            if (dr.areas?.length) a = [...a, ...dr.areas.filter((x) => !a.some((y) => y.id === x.id))];
            setGoal(dr.goal ?? null);
            if (dr.total >= MIN_TOTAL && dr.total <= MAX_TOTAL) setTotal(dr.total);
            setIds(dr.cafeIds?.length ? dr.cafeIds : null);
            setHandPicked(Boolean(dr.handPicked && dr.cafeIds?.length));
            setFromHome(Boolean(dr.fromHome));
            if (dr.split) setSplit(dr.split);
            if (dr.stock) setChoice({ stock: dr.stock as SleeveChoice["stock"], upload: null });
            steps.jump(Math.min(dr.i ?? 0, STEPS.indexOf("sleeve")));
          }
        } catch { /* start fresh */ }
        setAreas(a);
        setRestored(true);
      });
  }, [loading, user, profile?.role, supabase, router]);

  const byId = React.useMemo(() => new Map(cafes.map((c) => [c.id, c])), [cafes]);
  const chosen = React.useMemo(() => (ids ?? []).map((id) => byId.get(id)).filter(Boolean) as Cafe[], [ids, byId]);
  const eligible = React.useMemo(() => (startup ? eligibleCafes(cafes, areas, startup.category) : []), [cafes, areas, startup]);
  const others = React.useMemo(() => eligible.filter((c) => !(ids ?? []).includes(c.id)), [eligible, ids]);
  const cafesOf = (list: string[]) => list.map((id) => byId.get(id)).filter(Boolean) as Cafe[];

  // until they change the café list themselves, we pick it: the busiest cafés with room for the total
  React.useEffect(() => {
    if (!restored || !startup || handPicked || !cafes.length) return;
    const picked = pickCafes(total, eligible);
    if (sameIds(ids, picked)) return;
    setIds(picked);
    setSplit(evenSplit(total, cafesOf(picked)).split);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored, startup, handPicked, cafes.length, total, eligible]);

  // cafés brought from the home page get an even split once the network has loaded
  React.useEffect(() => {
    if (chosen.length && chosen.every((c) => split[c.id] === undefined)) setSplit(evenSplit(total, chosen).split);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen]);

  React.useEffect(() => {
    if (!restored || done || !user) return;
    if (i === 0 && goal === null && !fromHome) return;  // nothing answered yet
    const dr: Draft = { v: 2, i, goal, total, cafeIds: ids, handPicked, split, stock: choice.stock, fromHome, areas: areasChanged ? areas : undefined };
    try { localStorage.setItem(campaignDraftKey(user.id), JSON.stringify(dr)); } catch { /* ignore */ }
  }, [restored, done, user, i, goal, total, ids, handPicked, split, choice.stock, fromHome, areasChanged, areas]);

  const problem = chosen.length || restored ? splitProblem(total, chosen, split) : null;
  const placed = chosen.reduce((s, c) => s + (split[c.id] ?? 0), 0);

  // live price for the current split
  const key = chosen.map((c) => `${c.id}:${split[c.id] ?? 0}`).join(",");
  React.useEffect(() => {
    if (!chosen.length || problem) { setQuote(null); setQuoteErr(null); return; }
    let stale = false;
    const t = setTimeout(async () => {
      const { data, error } = await supabase.rpc("mp_quote_split", { p_lines: chosen.map((c) => ({ cafe_id: c.id, sleeves: split[c.id] })) });
      if (stale) return;
      setQuote(error ? null : (data as Quote));
      setQuoteErr(error ? error.message : null);
    }, 250);
    return () => { stale = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, Boolean(problem), supabase]);

  // the sleeve, redrawn when they change the stock or upload artwork
  React.useEffect(() => {
    if (!startup || i < STEPS.indexOf("sleeve")) return;
    let stale = false;
    renderSleeve(startup, choice, scanUrl).then((c) => { if (!stale) setDesign(c); }).catch(() => {});
    return () => { stale = true; };
  }, [startup, choice, i, scanUrl]);

  function pickGoal(g: Goal) {
    const start = GOALS.find((x) => x.id === g)!.start;
    setGoal(g);
    setTotal(start);
    if (chosen.length) setSplit(evenSplit(start, chosen).split);
    setTimeout(next, 220);
  }
  function changeTotal(v: number) {
    setTotal(v);
    if (chosen.length) setSplit(evenSplit(v, chosen).split);
  }
  const setOne = (id: string, v: number) => setSplit((s) => ({ ...s, [id]: v }));
  function changeCafes(list: string[]) {
    setIds(list);
    setHandPicked(true);
    setSplit(evenSplit(total, cafesOf(list)).split);
  }
  const changeAreas = (a: Area[]) => { setAreas(a); setAreasChanged(true); };

  async function launch() {
    if (!startup || !quote || !goal || problem) return;
    setBusy(true); setError(null);
    try {
      let designUrl: string | null = null;
      if (design) {
        const blob = await new Promise<Blob | null>((res) => design.toBlob(res, "image/png"));
        if (blob) {
          const path = `${user!.id}/${Date.now()}-sleeve.png`;
          const { error } = await supabase.storage.from("mp-sleeve-designs").upload(path, blob, { contentType: "image/png" });
          if (error) throw error;
          designUrl = supabase.storage.from("mp-sleeve-designs").getPublicUrl(path).data.publicUrl;
        }
      }
      const { error } = await supabase.rpc("mp_submit_campaign_split", {
        p_startup_id: startup.id, p_name: `${startup.name} · ${placesOf(chosen)}`, p_goal: goal,
        p_lines: chosen.map((c) => ({ cafe_id: c.id, sleeves: split[c.id] })),
        p_design: { stock: choice.stock, uploaded: Boolean(choice.upload), ...(scanUrl && startup.website && !choice.upload ? { scan_code: scanCode } : {}) },
        p_design_url: designUrl,
        p_locations: areasOf(chosen).map(({ label, bbox }) => ({ label, bbox })),
        p_roi: { impressions: total * PER },
      });
      if (error) throw error;
      // remember new places they looked in
      if (areasChanged) await supabase.from("mp_startups").update({ areas }).eq("id", startup.id);
      try { localStorage.removeItem(campaignDraftKey(user!.id)); } catch { /* ignore */ }
      forgetNetwork();
      // let the Divvit team know (the database already queued the email; this sends it)
      fetch("/api/campaigns/notify", { method: "POST" }).catch(() => {});
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!startup) return <FlowBar />;
  if (done) {
    return (
      <>
        <FlowBar progress={1} />
        <Question title="You're all set" sub="Someone from the Divvit team will reach out within 24 hours to set your start date."
          cta="Go to home" onContinue={() => router.push("/home#campaigns")}>
          <div className="mp-done"><CheckIcon /></div>
          <p className="mp-note" style={{ textAlign: "center" }}>You haven&apos;t been charged. Once we approve your campaign, we&apos;ll email you and let you know on your dashboard. Then you pay, and we print your sleeves and send them to your {plural(chosen.length, "café")}.</p>
        </Question>
      </>
    );
  }

  const step = STEPS[i];
  const price = quote ? money(quote.total_cents, { cents: true }) : "—";
  const exact = (c: number) => money(c, { cents: true });
  const suggested = goal ? GOALS.find((g) => g.id === goal)!.start : null;
  const pct = ((total - MIN_TOTAL) / (MAX_TOTAL - MIN_TOTAL)) * 100;
  const where_ = (c: Cafe) => [c.neighborhood, c.city].filter(Boolean).join(", ");

  return (
    <>
      <FlowBar progress={(i + 1) / STEPS.length} right={<Link href="/home" className="mp-link">Save & exit</Link>} />
      <div key={step} className={steps.stage}>
        {step === "goal" && (
          <Question title="What's the goal of this campaign?" sub="We'll suggest how many sleeves to start with." onContinue={next} canContinue={goal !== null}>
            <Choices cols={1} value={goal} onChange={pickGoal} options={GOALS.map((g) => ({
              value: g.id, label: g.label, hint: `${g.hint} We suggest ${num(g.start)} sleeves.`,
              art: <Art name={g.id === "awareness" ? "bulb" : "hands"} />,
            }))} />
            {fromHome && chosen.length > 0 && <p className="mp-note">The {plural(chosen.length, "café")} you picked on your home page {chosen.length === 1 ? "is" : "are"} in this campaign.</p>}
          </Question>
        )}

        {step === "total" && (
          <Question title="How many sleeves in total?"
            sub={suggested ? `For ${goalLabel(goal)!.toLowerCase()} we suggest ${num(suggested)}. Slide to change it.` : "Slide to pick a number."}
            onBack={back} onContinue={next}>
            <div className="mp-big"><b>{num(total)}</b><span>sleeves · about {num(total * PER)} people see your brand</span></div>
            <label className="mp-range">
              <input type="range" min={MIN_TOTAL} max={MAX_TOTAL} step={TOTAL_STEP} value={total} aria-label="Total sleeves" aria-valuetext={`${num(total)} sleeves`}
                style={{ "--p": `${pct}%` } as React.CSSProperties} onChange={(e) => changeTotal(Number(e.target.value))} />
              <div className="mp-range-ends"><span>{num(MIN_TOTAL)}</span><span>{num(MAX_TOTAL)}</span></div>
            </label>
            <p className="mp-note" style={{ textAlign: "center" }}>
              {quote && !problem ? `About ${price} across ${plural(chosen.length, "café")}. Next, you can change how many go to each.`
                : handPicked && problem?.more ? `Your ${plural(chosen.length, "café")} can't take that many yet. You can add cafés on the next step.`
                  : "Next, you'll see your cafés and how the sleeves are split."}
            </p>
          </Question>
        )}

        {step === "cafes" && (
          <Question title={`Split ${num(total)} sleeves across your cafés`} sub="We split them evenly. Change any number to put more in one place."
            onBack={back} onContinue={next} canContinue={!problem && Boolean(quote)} wide>
            {chosen.length > 0 && (
              <div className="mp-split" role="group" aria-label="Sleeves at each café">
                {chosen.map((c) => {
                  const v = split[c.id] ?? 0, room = roomAt(c);
                  return (
                    <div key={c.id} className={`sp-row${v < MIN_PER_CAFE || v > room ? " bad" : ""}`}>
                      <span className="sp-name">
                        <b>{c.name}</b>
                        <small>{where_(c)} · {num(room)} available{c.is_demo ? " · sample café" : ""}</small>
                      </span>
                      <span className="sp-step">
                        <button type="button" aria-label={`${SPLIT_STEP} fewer at ${c.name}`} disabled={v - SPLIT_STEP < MIN_PER_CAFE} onClick={() => setOne(c.id, v - SPLIT_STEP)}>−</button>
                        <input type="number" inputMode="numeric" min={MIN_PER_CAFE} max={room} step={SPLIT_STEP} value={v || ""} aria-label={`Sleeves at ${c.name}`}
                          onChange={(e) => setOne(c.id, Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                          onBlur={() => setOne(c.id, Math.min(room, Math.max(MIN_PER_CAFE, snap(v))))} />
                        <button type="button" aria-label={`${SPLIT_STEP} more at ${c.name}`} disabled={v + SPLIT_STEP > room} onClick={() => setOne(c.id, v + SPLIT_STEP)}>+</button>
                      </span>
                      <button type="button" className="sp-x" aria-label={`Remove ${c.name}`} title="Remove" onClick={() => changeCafes((ids ?? []).filter((x) => x !== c.id))}>
                        <Icon name="x" size={16} />
                      </button>
                    </div>
                  );
                })}
                <div className={`sp-foot${problem ? "" : " ok"}`}>
                  <span><b>{num(placed)}</b> of {num(total)} placed{quote && !problem ? ` · about ${price}` : ""}</span>
                  <button type="button" className="mp-link accent" onClick={() => setSplit(evenSplit(total, chosen).split)}>Split evenly</button>
                </div>
              </div>
            )}
            {problem && chosen.length > 0 && <div className="mp-error">{problem.text}</div>}
            {quoteErr && !problem && <div className="mp-error">{quoteErr}</div>}

            {chosen.length === 0 && eligible.length === 0 ? (
              <div className="sp-add">
                <div className="sp-add-head"><b>Where should your sleeves go?</b></div>
                <p className="mp-note">Search a city or neighborhood, then add cafés from it.</p>
                <AreaPicker areas={areas} onChange={changeAreas} cafes={cafes} category={startup.category} />
              </div>
            ) : adding || chosen.length === 0 ? (
              <div className="sp-add">
                <div className="sp-add-head">
                  <b>Add a café</b>
                  {chosen.length > 0 && <button type="button" className="mp-link" onClick={() => { setAdding(false); setWhere(false); }}>Done</button>}
                </div>
                {others.length === 0 ? <p className="mp-note">Every café in your areas is already in this campaign.</p> : (
                  <ul className="sp-list">
                    {others.slice(0, shown).map((c) => (
                      <li key={c.id}>
                        <span className="sp-name"><b>{c.name}</b><small>{where_(c)} · {canTake(c) ? `${num(roomAt(c))} available` : "no sleeves free this month"}</small></span>
                        <button type="button" className="mp-btn sm" disabled={!canTake(c)} onClick={() => changeCafes([...(ids ?? []), c.id])}>Add</button>
                      </li>
                    ))}
                  </ul>
                )}
                {others.length > shown && <button type="button" className="mp-btn more" onClick={() => setShown((s) => s + 10)}>Show more cafés</button>}
                {where
                  ? <AreaPicker areas={areas} onChange={changeAreas} cafes={cafes} category={startup.category} />
                  : <button type="button" className="mp-link accent" style={{ alignSelf: "flex-start" }} onClick={() => setWhere(true)}>Look in another area</button>}
              </div>
            ) : (
              <button type="button" className="mp-btn sp-addbtn" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Add a café</button>
            )}
          </Question>
        )}

        {step === "sleeve" && (
          <Question title="Your sleeve design" sub="This is what people will hold, so we recommend uploading your own." onBack={back} onContinue={next} canContinue={Boolean(design)} wide>
            <CupMockup design={design} base={sleeveBase(choice)} hint />
            <div className={`mp-upload${choice.upload ? " done" : ""}`}>
              <div className="t">
                <b>{choice.upload ? "Your design is on the cup" : "Upload your own design"}{!choice.upload && <span className="mp-rec">Recommended</span>}</b>
                <small>PNG or JPG, up to 8 MB, {SLEEVE_W} × {SLEEVE_H} px. Start from our template so nothing important gets cut off.</small>
              </div>
              <div className="acts">
                <button type="button" className="mp-btn primary" onClick={() => upload.current?.click()}>{choice.upload ? "Replace design" : "Upload design"}</button>
                <button type="button" className="mp-link accent" onClick={downloadTemplate}>Download template</button>
              </div>
            </div>
            {choice.upload ? (
              <button type="button" className="mp-link" style={{ alignSelf: "center" }} onClick={() => setChoice({ ...choice, upload: null })}>Use the sleeve we made from your profile instead</button>
            ) : (
              <div className="mp-or">
                <span>No design yet? We made the one on the cup from your profile. Pick a color for it:</span>
                <div className="mp-swatches">
                  {SLEEVE_STOCKS.map((s) => (
                    <button key={s.id} type="button" aria-label={s.label} title={s.label} className={`mp-swatch${choice.stock === s.id ? " on" : ""}`}
                      style={{ background: `linear-gradient(135deg, ${s.base} 60%, ${s.ink} 60%)` }} onClick={() => setChoice({ stock: s.id, upload: null })} />
                  ))}
                </div>
              </div>
            )}
            {error && <div className="mp-error">{error}</div>}
            <input ref={upload} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";  // picking the same file again should still work
              if (!f) return;
              if (!/^image\/(png|jpeg)$/.test(f.type)) { setError("Use a PNG or JPG file."); return; }
              if (f.size > 8 * 1024 * 1024) { setError("That file is over 8 MB. Export a smaller PNG or JPG."); return; }
              setError(null);
              const r = new FileReader();
              r.onload = () => setChoice({ ...choice, upload: String(r.result) });
              r.readAsDataURL(f);
            }} />
          </Question>
        )}

        {step === "review" && (
          <Question title="Ready to send?" sub="The Divvit team reviews every campaign before it goes to cafés." onBack={back} cta="Send for review"
            onContinue={launch} canContinue={Boolean(quote) && !problem && goal !== null} busy={busy}>
            <div className="mp-summary">
              <div className="row"><span>Goal</span><b>{goalLabel(goal) ?? "—"}</b></div>
              <div className="row"><span>Cafés</span><b>{num(chosen.length)} · {placesOf(chosen)}</b></div>
              <div className="row"><span>Sleeves</span><b>{num(total)}</b></div>
              <div className="row"><span>People who&apos;ll see it</span><b>≈ {num(total * PER)}</b></div>
              <div className="row"><span>Start date</span><b>Set with the Divvit team</b></div>
              {quote && quote.discount_cents > 0 && <div className="row"><span>Volume discount</span><b style={{ color: "#1f9d63" }}>−{exact(quote.discount_cents)}</b></div>}
              <div className="row total"><span>Projected price</span><b>{price}</b></div>
            </div>
            {quote && (
              <>
                <button type="button" className="mp-link" style={{ alignSelf: "flex-start" }} onClick={() => setShowLines((s) => !s)}>
                  {showLines ? "Hide" : "See"} sleeves and price for each café
                </button>
                {showLines && (
                  <div className="mp-lines">
                    {quote.lines.map((l) => (
                      <div key={l.cafe_id}><span>{l.name}<small>{[l.neighborhood, `${num(l.sleeves)} sleeves`].filter(Boolean).join(" · ")}</small></span><b>{exact(l.price_cents)}</b></div>
                    ))}
                    {quote.discount_cents > 0 && <div><span>Volume discount</span><b style={{ color: "#1f9d63" }}>−{exact(quote.discount_cents)}</b></div>}
                    <div><span>Service fee</span><b>{exact(quote.fee_cents)}</b></div>
                    <div className="total"><span>Total</span><b>{exact(quote.total_cents)}</b></div>
                  </div>
                )}
              </>
            )}
            {quote && quote.lines.some((l) => l.is_demo) && (
              <div className="mp-found"><span>
                {quote.lines.every((l) => l.is_demo)
                  ? (quote.lines.length === 1 ? "This is a sample café" : "These are all sample cafés")
                  : plural(quote.lines.filter((l) => l.is_demo).length, "of these is a sample café", "of these are sample cafés")}.
                {" "}Sample cafés show what&apos;s possible in this area but can&apos;t run campaigns. The Divvit team will match you with real cafés nearby, and you only ever pay for real ones.
              </span></div>
            )}
            {problem && <div className="mp-error">{problem.text}</div>}
            <p className="mp-note">You won&apos;t be charged now. Someone from the Divvit team will reach out within 24 hours to set your start date and confirm the final price. Then you pay on your dashboard, and we print your sleeves and send them to your cafés.</p>
            {error && <div className="mp-error">{error}</div>}
          </Question>
        )}
      </div>
    </>
  );
}
