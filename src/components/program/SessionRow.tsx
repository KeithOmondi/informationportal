import type { ReactNode } from "react";
import { ChevronDown, Coffee, MapPin, Presentation, User } from "lucide-react";
import type { AgendaSession, SessionType } from "./program.types";
import { SegmentBanner } from "./SegmentBanner";

type Kind = Exclude<SessionType, "break">;

// Each type has its own colour: the badge, and the edge of the card
const BADGE: Record<Kind, { label: string; cls: string; edge: string }> = {
  plenary: { label: "Plenary", cls: "bg-[#E3EEE5] text-[#1E4A2B]", edge: "before:bg-[#2F5D3A]" },
  panel: { label: "Panel", cls: "bg-[#F7EDCF] text-[#6B4F0C]", edge: "before:bg-[#B8973F]" },
  breakout: { label: "Breakout", cls: "bg-[#DEEAF7] text-[#1D3F6E]", edge: "before:bg-[#3B6EA8]" },
};

/**
 * One line of the timeline. From the sm breakpoint up: the time column, the rail with its dot, and the content.
 * On a phone there is no side column: the time sits inside the card (or at the start of a break line), so the
 * content gets the whole width.
 */
function Row({ session, isFirst, isLast, children }: { session: AgendaSession; isFirst: boolean; isLast: boolean; children: ReactNode }) {
  const isBreak = session.type === "break";
  return (
    <li className="grid grid-cols-1 sm:grid-cols-[84px_18px_minmax(0,1fr)] sm:gap-x-3.5">
      <div className={`hidden text-right tabular-nums sm:block ${isBreak ? "pt-1.5" : "pt-4"}`}>
        <b className={`block text-sm ${isBreak ? "font-medium text-[#5F6B63]" : "font-bold text-[#1F2A22]"}`}>{session.start}</b>
        {!isBreak && <span className="text-xs text-[#6E7872]">{session.end}</span>}
      </div>
      {/* the rail: one continuous line, a dot per session; the live one is filled */}
      <div className="relative hidden sm:block" aria-hidden="true">
        <span className={`absolute left-1/2 w-px -translate-x-1/2 bg-[#DDE2DB] ${isFirst ? "top-5" : "top-0"} ${isLast ? "h-5" : "bottom-0"}`} />
        <span
          className={`absolute left-1/2 -translate-x-1/2 rounded-full border-2 ${
            isBreak ? "top-2 size-[7px]" : "top-[18px] size-[13px]"
          } ${session.isLive ? "border-[#2F5D3A] bg-[#2F5D3A] shadow-[0_0_0_5px_rgba(47,93,58,0.16)]" : "border-[#B9C0B8] bg-[#F7F8F6]"}`}
        />
      </div>
      <div className="min-w-0 pb-3 sm:pb-3.5">{children}</div>
    </li>
  );
}

function Segment({ title }: { title: string }) {
  return (
    <li className="pb-3 sm:pb-3.5">
      <SegmentBanner title={title} />
    </li>
  );
}

export function BreakRow({ session, isFirst, isLast }: { session: AgendaSession; isFirst: boolean; isLast: boolean }) {
  return (
    <>
    {session.segment && <Segment title={session.segment} />}
    <Row session={session} isFirst={isFirst} isLast={isLast}>
      <div className="flex items-center gap-2 rounded-lg px-1 py-1.5 text-[13px] text-[#6E7872] sm:px-0 sm:pt-1">
        <span className="font-semibold tabular-nums text-[#5F6B63] sm:hidden">{session.start}</span>
        <Coffee size={16} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0">
          {session.title}
          {session.venue ? ` · ${session.venue}` : ""}
          {session.speakers.length ? ` · ${session.speakers.map((p) => p.name).join(", ")}` : ""}
        </span>
      </div>
    </Row>
    </>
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

// A panel split into topics (several speakers sharing one "role") is laid out as the printed programme has it:
// each topic once, with its discussants beside it. Returns null for any other list of speakers.
function byTopic<T extends { role?: string | null }>(speakers: T[]): { topic: string; people: T[] }[] | null {
  if (!speakers.every((p) => p.role)) return null;
  const groups: { topic: string; people: T[] }[] = [];
  for (const p of speakers) {
    const last = groups[groups.length - 1];
    if (last && last.topic === p.role) last.people.push(p);
    else groups.push({ topic: p.role as string, people: [p] });
  }
  return groups.some((g) => g.people.length > 1) ? groups : null;
}

/** A session card. The header is a button, so Enter and Space expand it; one card is open at a time. */
export function SessionCard({ session: s, isFirst, isLast, open, onToggle, onOpenBio, onOpenPresentation }: CardProps) {
  const badge = BADGE[s.type as Kind];
  const panelId = `session-${s.id}`;
  const topics = byTopic(s.speakers);
  const bioId = s.speakers.find((p) => p.bioId)?.bioId ?? null;
  const hasDetail = !!(s.description || bioId || s.presentationId);
  const small =
    "inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7E2] bg-white px-3 py-2 text-xs font-semibold text-[#1F2A22] transition-colors hover:border-[#2F5D3A] hover:text-[#2F5D3A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5D3A]";

  return (
    <>
    {s.segment && <Segment title={s.segment} />}
    <Row session={s} isFirst={isFirst} isLast={isLast}>
      <article
        className={`relative overflow-hidden rounded-xl border shadow-[0_1px_2px_rgba(31,42,34,0.05)] transition-shadow before:absolute before:inset-y-0 before:left-0 before:w-1 hover:shadow-[0_6px_20px_rgba(31,42,34,0.09)] ${
          badge?.edge ?? ""
        } ${s.isLive ? "border-[#2F5D3A] bg-[#F3F9F4]" : "border-[#E4E7E2] bg-white"}`}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={hasDetail ? open : undefined}
          aria-controls={hasDetail ? panelId : undefined}
          className="block w-full min-w-0 py-3.5 pl-4 pr-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2F5D3A] sm:pl-5 sm:pr-4"
        >
          <span className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
            {/* phone: the time lives here, since there is no time column */}
            <span className="inline-flex shrink-0 items-center rounded-md bg-[#2F5D3A] px-2 py-0.5 text-[11px] font-bold tabular-nums text-white sm:hidden">
              {s.start} – {s.end}
            </span>
            {badge && <span className={`shrink-0 whitespace-nowrap rounded-full px-[9px] py-0.5 text-[11px] font-semibold tracking-wide ${badge.cls}`}>{badge.label}</span>}
            {s.isLive && (
              <span className="inline-flex shrink-0 items-center gap-[5px] whitespace-nowrap rounded-full bg-[#2F5D3A] px-[9px] py-0.5 text-[11px] font-semibold text-white">
                <span className="size-1.5 animate-pulse rounded-full bg-[#9BD6A8]" aria-hidden="true" />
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
          <span className="block text-[16px] font-semibold leading-snug text-[#1F2A22] sm:text-[17px]">{s.title}</span>
          {s.chair && (
            <span className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#8A6D1F]">
              <span className="h-px w-3 bg-[#B8973F]" aria-hidden="true" />
              Chair: {s.chair}
            </span>
          )}
          {s.speakers.length > 0 &&
            (topics ? (
              <span role="table" aria-label="Topics and discussants" className="mt-3 block overflow-hidden rounded-lg border border-[#E4E7E2] bg-white">
                {topics.map((g, i) => (
                  <span key={`${g.topic}-${i}`} role="row" className="grid grid-cols-1 border-t border-[#E4E7E2] first:border-t-0 sm:grid-cols-2">
                    <span role="cell" className="bg-[#F7F8F6] px-3 py-2.5 text-[13px] font-semibold leading-snug text-[#1F2A22] sm:border-r sm:border-[#E4E7E2]">
                      {g.topic}
                    </span>
                    <span role="cell" className="block min-w-0 px-3 py-2.5">
                      <span className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.14em] text-[#2F5D3A]">Discussants</span>
                      {g.people.map((p, j) => (
                        <span key={`${p.name}-${j}`} className="flex items-center gap-2.5 py-1 text-[13px] text-[#1F2A22]">
                          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-[#E8F0EA] text-[10px] font-bold text-[#2F5D3A]">
                            {p.initials}
                          </span>
                          <span className="min-w-0">{p.name}</span>
                        </span>
                      ))}
                    </span>
                  </span>
                ))}
              </span>
            ) : s.speakers.some((p) => p.role) ? (
              // Speakers with offices: a table (Speaker | Office). Spans, not <table>, because this sits inside a button.
              <span role="table" aria-label="Speakers" className="mt-3 block overflow-hidden rounded-lg border border-[#E4E7E2] bg-white">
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
                    <span role="cell" className="flex min-w-0 items-center gap-2.5 text-[13px] font-semibold text-[#1F2A22]">
                      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-[#E8F0EA] text-[10px] font-bold text-[#2F5D3A]">
                        {p.initials}
                      </span>
                      <span className="min-w-0">{p.name}</span>
                    </span>
                    <span role="cell" className="pl-[38px] text-[12px] leading-snug text-[#5F6B63] sm:pl-0">
                      {p.role ?? ""}
                    </span>
                  </span>
                ))}
              </span>
            ) : (
              <span className="mt-2.5 flex flex-wrap gap-x-4 gap-y-2">
                {s.speakers.map((p, i) => (
                  <span key={`${p.name}-${i}`} className="inline-flex items-center gap-2 text-[13px] text-[#5F6B63]">
                    <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-[#E8F0EA] text-[10px] font-bold text-[#2F5D3A]">
                      {p.initials}
                    </span>
                    {p.name}
                  </span>
                ))}
              </span>
            ))}
        </button>

        {open && hasDetail && (
          <div id={panelId} className="pb-4 pl-4 pr-3 sm:pl-5 sm:pr-4">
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
    </>
  );
}
