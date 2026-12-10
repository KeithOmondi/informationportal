// The judges' menu on a phone or tablet: the four pages used most as tabs along the bottom, and "More", which
// slides up the rest. The desktop keeps the sidebar.

import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BellRing, BookOpen, Calendar, CalendarDays, Grid2x2, Home, Image as ImageIcon, Lock, LogOut,
  Plane, PlayCircle, Truck, X, Zap, type LucideIcon,
} from "lucide-react";
import { useAppDispatch } from "../../store/hooks";
import { logoutUser } from "../../store/slices/adminAuthSlice";
import { OPEN_TUTORIAL_EVENT } from "./TutorialPopup";

interface Item {
  to: string;
  label: string;
  icon: LucideIcon;
}

const TABS: Item[] = [
  { to: "/judge/dashboard", label: "Home", icon: Home },
  { to: "/judge/documents", label: "Programme", icon: CalendarDays },
  { to: "/judge/information", label: "Info", icon: BookOpen },
  { to: "/judge/view-documents", label: "Confidential", icon: Lock },
];

const MORE: Item[] = [
  { to: "/judge/notices", label: "Notice Board", icon: BellRing },
  { to: "/judge/events", label: "Events", icon: Calendar },
  { to: "/judge/gallery", label: "Gallery", icon: ImageIcon },
  { to: "/judge/tickets", label: "Air Tickets", icon: Plane },
  { to: "/judge/utilities", label: "Utilities", icon: Zap },
  { to: "/judge/moving", label: "My Transfer", icon: Truck },
];

const Badge = ({ count }: { count: number }) =>
  count ? (
    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-red-600 px-0.5 text-[9px] font-black leading-none text-white">
      {count > 9 ? "9+" : count}
      <span className="sr-only"> new</span>
    </span>
  ) : null;

const TabFace = ({ icon: Icon, label, active, badge = 0 }: { icon: LucideIcon; label: string; active: boolean; badge?: number }) => (
  <>
    <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors ${active ? "bg-[#355E3B] text-white" : "text-slate-500"}`}>
      <span className="relative">
        <Icon size={19} strokeWidth={active ? 2.4 : 2} />
        <Badge count={badge} />
      </span>
    </span>
    <span className={`text-[10px] leading-none ${active ? "font-black text-[#355E3B]" : "font-semibold text-slate-500"}`}>{label}</span>
  </>
);

const tab = "flex min-w-0 flex-1 flex-col items-center gap-1 py-2 active:scale-95 transition-transform";

interface Props {
  newViewDocs: number;
  newTickets: number;
}

const JudgeTabBar = ({ newViewDocs, newTickets }: Props) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const badgeOf = (to: string) => (to === "/judge/view-documents" ? newViewDocs : to === "/judge/tickets" ? newTickets : 0);
  const inMore = MORE.some((m) => pathname === m.to);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const logout = async () => {
    setOpen(false);
    try {
      await dispatch(logoutUser(false)).unwrap();
    } catch {
      // the session is cleared here even when the server cannot be reached
    }
    navigate("/login");
  };

  const tile = "relative flex flex-col items-center gap-2 rounded-2xl border px-2 py-4 text-center text-[11px] font-bold leading-tight active:scale-95 transition-transform";

  return (
    <>
      <nav aria-label="Main" className="relative z-40 flex shrink-0 border-t border-slate-200 bg-white px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] lg:hidden">
        {TABS.map((t) => {
          const active = pathname === t.to && !open;
          return (
            <Link key={t.to} to={t.to} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined} className={tab}>
              <TabFace icon={t.icon} label={t.label} active={active} badge={badgeOf(t.to)} />
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={tab}>
          <TabFace icon={Grid2x2} label="More" active={open || inMore} badge={MORE.reduce((n, m) => n + badgeOf(m.to), 0)} />
        </button>
      </nav>

      {open && (
        <div className="fixed inset-0 z-[120] flex items-end bg-slate-900/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="More"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl bg-white px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl animate-in slide-in-from-bottom duration-300"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-300" aria-hidden="true" />
            <div className="flex items-center justify-between py-3">
              <h2 className="font-serif text-lg font-bold text-[#355E3B]">More</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-full bg-slate-100 p-2 text-slate-500">
                <X size={16} />
              </button>
            </div>
            <div className="mx-auto grid max-w-md grid-cols-3 gap-3">
              {MORE.map(({ to, label, icon: Icon }) => {
                const active = pathname === to;
                const count = badgeOf(to);
                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setOpen(false)}
                    className={`${tile} ${active ? "border-[#355E3B] bg-[#355E3B]/5 text-[#355E3B]" : "border-slate-100 bg-slate-50 text-slate-700"}`}
                  >
                    <span className="relative flex size-11 items-center justify-center rounded-full bg-white text-[#355E3B] shadow-sm">
                      <Icon size={20} />
                      <Badge count={count} />
                    </span>
                    {label}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  window.dispatchEvent(new Event(OPEN_TUTORIAL_EVENT));
                }}
                className={`${tile} border-slate-100 bg-slate-50 text-slate-700`}
              >
                <span className="flex size-11 items-center justify-center rounded-full bg-white text-[#355E3B] shadow-sm">
                  <PlayCircle size={20} />
                </span>
                Tutorial
              </button>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="mx-auto mt-4 flex w-full max-w-md items-center justify-center gap-2 rounded-xl border border-red-100 py-3.5 text-[11px] font-black uppercase tracking-widest text-red-700 active:bg-red-50"
            >
              <LogOut size={16} /> End session
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default JudgeTabBar;
