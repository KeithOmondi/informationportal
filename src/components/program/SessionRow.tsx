import type { ReactNode } from "react";
import { ChevronDown, Coffee, MapPin, Presentation, User } from "lucide-react";
import type { AgendaSession, SessionType } from "./program.types";

const BADGE: Record<Exclude<SessionType, "break">, { label: string; cls: string }> = {
  plenary: { label: "Plenary", cls: "bg-[#E3EEE5] text-[#1E4A2B]" },
  panel: { label: "Panel", cls: "bg-[#F7EDCF] text-[#6B4F0C]" },
  breakout: { label: "Breakout", cls: "bg-[#DEEAF7] text-[#1D3F6E]" },
};

/** The time column, the rail with its dot, and the content: shared by sessions and breaks. */
function Row({ session, isFirst, isLast, children }: { session: AgendaSession; isFirst: boolean; isLast: boolean; children: ReactNode }) {
  const isBreak = session.type === "break";
  return (
    <li className="grid grid-cols-[56px_14px_minmax(0,1fr)] gap-x-2 sm:grid-cols-[80px_16px_minmax(0,1fr)] sm:gap-x-3.5">
      <div className={`text-right tabular-nums ${isBreak ? "pt-1.5" : "pt-3.5"}`}>
        <b className={`block text-[13px] sm:text-sm ${isBreak ? "font-medium text-[#5F6B63]" : "font-bold text-[#1F2A22]"}`}>{session.start}</b>
        {!isBreak && <span className="text-xs text-[#6E7872]">{session.end}</span>}
      </div>
      {/* the rail: one continuous line, a dot per session; the live one is filled */}
      <div className="relative" aria-hidden="true">
        <span className={`absolute left-1/2 w-px -translate-x-1/2 bg-[#E4E7E2] ${isFirst ? "top-5" : "top-0"} ${isLast ? "h-5" : "bottom-0"}`} />
        <span
          className={`absolute left-1/2 -translate-x-1/2 rounded-full border-2 ${
            isBreak ? "top-2 size-[7px]" : "top-4 size-[11px]"
          } ${session.isLive ? "border-[#2F5D3A] bg-[#2F5D3A] shadow-[0_0_0_4px_rgba(47,93,58,0.15)]" : "border-[#B9C0B8] bg-[#F7F8F6]"}`}
        />
      </div>
      <div className="min-w-0 pb-3">{children}</div>
    </li>
  );
}

export function BreakRow({ session, isFirst, isLast }: { session: AgendaSession; isFirst: boolean; isLast: boolean }) {
  return (
    <Row session={session} isFirst={isFirst} isLast={isLast}>
      <div className="flex items-center gap-2 pb-2 pt-1 text-[13px] text-[#6E7872]">
        <Coffee size={16} aria-hidden="true" />
        <span>
          {session.title}
          {session.venue ? ` · ${session.venue}` : ""}
          {session.speakers.length ? ` · ${session.speakers.map((p) => p.name).join(", ")}` : ""}
        </span>
      </div>
    </Row>
  );
}

interface CardProps {
  session: AgendaSession;
  isFirst: boolean;
  isLast: boolean;
  open: boolean;
  onToggle: () => void;
  onOpenBio: (bioId: string) => void;
  onOpenPresentation: (id: string) => void;
}

/** A session card. The header is a button, so Enter and Space expand it; one card is open at a time. */
export function SessionCard({ session: s, isFirst, isLast, open, onToggle, onOpenBio, onOpenPresentation }: CardProps) {
  const badge = BADGE[s.type as Exclude<SessionType, "break">];
  const panelId = `session-${s.id}`;
  const bioId = s.speakers.find((p) => p.bioId)?.bioId ?? null;
  const hasDetail = !!(s.description || bioId || s.presentationId);
  const small =
    "inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7E2] bg-white px-3 py-1.5 text-xs font-semibold text-[#1F2A22] transition-colors hover:border-[#2F5D3A] hover:text-[#2F5D3A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5D3A]";

  return (
    <Row session={s} isFirst={isFirst} isLast={isLast}>
      <article className={`rounded-xl border bg-white transition-shadow hover:shadow-[0_2px_10px_rgba(31,42,34,0.06)] ${s.isLive ? "border-[#2F5D3A]" : "border-[#E4E7E2]"}`}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={hasDetail ? open : undefined}
          aria-controls={hasDetail ? panelId : undefined}
          className="block w-full min-w-0 rounded-xl px-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5D3A] sm:px-4"
        >
          <span className="mb-2 flex flex-wrap items-center gap-2">
            {badge && <span className={`shrink-0 whitespace-nowrap rounded-full px-[9px] py-0.5 text-[11px] font-semibold tracking-wide ${badge.cls}`}>{badge.label}</span>}
            {s.isLive && (
              <span className="inline-flex shrink-0 items-center gap-[5px] whitespace-nowrap rounded-full bg-[#2F5D3A] px-[9px] py-0.5 text-[11px] font-semibold text-white">
                <span className="size-1.5 rounded-full bg-white" aria-hidden="true" />
                Happening now
              </span>
            )}
            {s.venue && (
              <span className="inline-flex items-center gap-1 text-xs text-[#5F6B63]">
                <MapPin size={14} aria-hidden="true" />
                {s.venue}
              </span>
            )}
            {hasDetail && <ChevronDown size={18} aria-hidden="true" className={`ml-auto text-[#6E7872] transition-transform ${open ? "rotate-180" : ""}`} />}
          </span>
          <span className="block text-[15px] font-semibold leading-snug text-[#1F2A22] sm:text-base">{s.title}</span>
          {s.chair && <span className="mt-1 block text-[11px] font-bold uppercase tracking-wide text-[#8A6D1F]">Chair: {s.chair}</span>}
          {s.speakers.length > 0 &&
            (s.speakers.some((p) => p.role) ? (
              // Speakers with offices: a table (Speaker | Office). Spans, not <table>, because this sits inside a button.
              <span role="table" aria-label="Speakers" className="mt-3 block overflow-hidden rounded-lg border border-[#E4E7E2]">
                <span role="row" className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-x-4 border-b border-[#B8973F]/40 bg-[#E8F0EA] px-3 py-1.5 sm:grid">
                  <span role="columnheader" className="text-[10px] font-black uppercase tracking-[0.14em] text-[#2F5D3A]">Speaker</span>
                  <span role="columnheader" className="text-[10px] font-black uppercase tracking-[0.14em] text-[#2F5D3A]">Office / role</span>
                </span>
                {s.speakers.map((p, i) => (
                  <span
                    key={`${p.name}-${i}`}
                    role="row"
                    className="grid grid-cols-1 items-center gap-x-4 gap-y-0.5 border-t border-[#E4E7E2] px-3 py-2 first:border-t-0 even:bg-[#F7F8F6] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
                  >
                    <span role="cell" className="flex min-w-0 items-center gap-2 text-[13px] font-semibold text-[#1F2A22]">
                      <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-[#E8F0EA] text-[10px] font-bold text-[#2F5D3A]">
                        {p.initials}
                      </span>
                      <span className="min-w-0">{p.name}</span>
                    </span>
                    <span role="cell" className="pl-8 text-[12px] leading-snug text-[#5F6B63] sm:pl-0">
                      {p.role ?? ""}
                    </span>
                  </span>
                ))}
              </span>
            ) : (
              <span className="mt-2.5 flex flex-wrap gap-x-4 gap-y-2">
                {s.speakers.map((p, i) => (
                  <span key={`${p.name}-${i}`} className="inline-flex items-center gap-[7px] text-[13px] text-[#5F6B63]">
                    <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-[#E8F0EA] text-[10px] font-bold text-[#2F5D3A]">
                      {p.initials}
                    </span>
                    {p.name}
                  </span>
                ))}
              </span>
            ))}
        </button>

        {open && hasDetail && (
          <div id={panelId} className="px-3 pb-4 sm:px-4">
            {s.description && <p className="mb-3 border-t border-[#E4E7E2] pt-3 text-sm leading-relaxed text-[#5F6B63]">{s.description}</p>}
            <div className={`flex flex-wrap gap-2 ${s.description ? "" : "border-t border-[#E4E7E2] pt-3"}`}>
              {bioId && (
                <button type="button" className={small} onClick={() => onOpenBio(bioId)}>
                  <User size={15} aria-hidden="true" /> Speaker bios
                </button>
              )}
              {s.presentationId && (
                <button type="button" className={small} onClick={() => onOpenPresentation(s.presentationId!)}>
                  <Presentation size={15} aria-hidden="true" /> Presentation
                </button>
              )}
            </div>
          </div>
        )}
      </article>
    </Row>
  );
}
