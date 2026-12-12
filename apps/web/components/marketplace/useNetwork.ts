"use client";

import React from "react";
import { useMp } from "./session";
import { CAFE_COLUMNS, type Cafe } from "@/lib/marketplace/types";

let cache: Cafe[] | null = null;

/** The café network, fetched once per page load, with what each café can still take this month
    (mp_available_sleeves; a separate call because mp_cafes is readable column by column). */
export function useNetwork() {
  const { supabase } = useMp();
  const [cafes, setCafes] = React.useState<Cafe[]>(cache ?? []);
  React.useEffect(() => {
    if (cache) { setCafes(cache); return; }
    let stale = false;
    Promise.all([supabase.from("mp_cafes").select(CAFE_COLUMNS), supabase.rpc("mp_available_sleeves")]).then(([{ data }, { data: free }]) => {
      const room = new Map(((free as { id: string; available: number }[] | null) ?? []).map((r) => [r.id, r.available]));
      cache = ((data as Cafe[] | null) ?? []).map((c) => (room.has(c.id) ? { ...c, available_sleeves: room.get(c.id) } : c));
      if (!stale) setCafes(cache);
    });
    return () => { stale = true; };
  }, [supabase]);
  return cafes;
}

/** after a campaign is sent its cafés have fewer sleeves free: fetch the network again next time */
export function forgetNetwork() {
  cache = null;
}
