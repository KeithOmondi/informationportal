// src/components/UpdateNotice.tsx
//
// A one-time greeting after the portal moved to a new server, so that people know to sign in again instead of
// thinking the system is broken. Each device sees it until "OK" is pressed; OK refreshes the page.
//
// It stops showing by itself after SHOW_UNTIL. To announce a later change, give it a new NOTICE_KEY and date.

import { useState } from "react";
import { RefreshCw } from "lucide-react";

const NOTICE_KEY = "portal-notice-2026-11-30";
const SHOW_UNTIL = "2026-12-14";

const nairobi = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", ...options });

/** Morning up to and including the noon hour, then afternoon, then evening (Nairobi time). */
const greeting = (now = new Date()) => {
  const hour = Number(nairobi({ hour: "2-digit", hourCycle: "h23" }).format(now));
  return hour < 13 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
};

const stillCurrent = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date()) <= SHOW_UNTIL;

const alreadySeen = () => {
  try { return window.localStorage.getItem(NOTICE_KEY) === "ok"; } catch { return false; }
};

/** True only when the choice was really kept: without that, refreshing would bring the notice straight back. */
const remember = () => {
  try {
    window.localStorage.setItem(NOTICE_KEY, "ok");
    return window.localStorage.getItem(NOTICE_KEY) === "ok";
  } catch {
    return false;
  }
};

const UpdateNotice = () => {
  const [open, setOpen] = useState(() => stillCurrent() && !alreadySeen());
  const [refreshing, setRefreshing] = useState(false);

  if (!open) return null;

  const ok = () => {
    if (!remember()) return setOpen(false);
    setRefreshing(true);
    window.location.reload();
  };

  return (
    // Above the tutorial video, so this is read first
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="update-notice-title">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-white text-center shadow-2xl">
        <div className="bg-[#355E3B] px-6 py-5 text-white">
          <h2 id="update-notice-title" className="font-serif text-xl font-bold">{greeting()}!</h2>
          <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.18em] text-white/75">High Court Information Portal</p>
        </div>
        <div className="space-y-3 px-6 py-5 text-sm leading-relaxed text-slate-700">
          <p>We have updated the portal. Please press <strong>OK</strong> to refresh, then sign in with your <strong>PJ number</strong>.</p>
          <p className="text-xs text-slate-500">Deputy Registrars: sign in with your email and password as usual.</p>
        </div>
        <div className="px-6 pb-6">
          <button
            autoFocus
            onClick={ok}
            disabled={refreshing}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#355E3B] px-4 py-3 text-sm font-bold text-white hover:bg-[#2b4d31] disabled:opacity-70"
          >
            {refreshing ? <><RefreshCw size={16} className="animate-spin" /> Refreshing…</> : "OK"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UpdateNotice;
