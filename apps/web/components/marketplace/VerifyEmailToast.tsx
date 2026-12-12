"use client";

/* The pop-up at the bottom of the screen that asks people to confirm their email,
   with a Resend button. Shown on the "Check your inbox" screens after sign-up and
   when someone tries to sign in before confirming. */

import React from "react";
import { useMp } from "./session";
import { Icon } from "./dashboard/icons";

const WAIT = 60;  // seconds between resends (Supabase limits how often it sends)

export function VerifyEmailToast({ email, next, justSent = false }: { email: string; next: string; justSent?: boolean }) {
  const { supabase } = useMp();
  const [hidden, setHidden] = React.useState(false);
  const [wait, setWait] = React.useState(justSent ? WAIT : 0);
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function resend() {
    setBusy(true); setStatus(null);
    const { error } = await supabase.auth.resend({
      type: "signup", email, options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    setBusy(false);
    if (error) {
      const secs = /(\d+)\s*seconds?/i.exec(error.message);
      if (secs) setWait(Number(secs[1]));
      setStatus(secs ? `You can send another in ${secs[1]} seconds.` : error.message);
      return;
    }
    setWait(WAIT);
    setStatus("Sent again. It can take a minute, so check your spam folder too.");
  }

  if (hidden) return null;
  return (
    <div className="mp-toast" role="status" aria-live="polite">
      <span className="dot" aria-hidden="true" />
      <span className="t">
        <b>Confirm your email</b>
        <span>{status ?? <>We sent a link to <em>{email}</em>. Open it to finish signing up.</>}</span>
      </span>
      <button type="button" className="cta" disabled={busy || wait > 0} onClick={resend}>
        {busy ? "Sending…" : wait > 0 ? `Resend in ${wait}s` : "Resend email"}
      </button>
      <button type="button" className="x" aria-label="Hide this message" onClick={() => setHidden(true)}><Icon name="x" size={16} /></button>
    </div>
  );
}
