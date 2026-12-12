"use client";

/* A dialog over a dimmed page. Closes on Escape, a click on the backdrop or the ×;
   focus moves into it when it opens and back to where it was when it closes. */

import React from "react";
import { Icon } from "./dashboard/icons";

export function Modal({ open, onClose, title, sub, children, wide }: {
  open: boolean; onClose: () => void; title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode; wide?: boolean;
}) {
  const panel = React.useRef<HTMLDivElement>(null);
  const close = React.useRef(onClose);
  close.current = onClose;
  const titleId = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="mp-modal-wrap" onMouseDown={(e) => { if (e.target === e.currentTarget) close.current(); }}>
      <div ref={panel} className={`mp-modal${wide ? " wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <button type="button" className="mp-modal-x" aria-label="Close" onClick={() => close.current()}><Icon name="x" size={18} /></button>
        <h2 id={titleId}>{title}</h2>
        {sub && <p className="mp-modal-sub">{sub}</p>}
        {children}
      </div>
    </div>
  );
}
