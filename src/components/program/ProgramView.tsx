import { useEffect, useState } from "react";
import { AxiosError } from "axios";
import { FileText, SearchX } from "lucide-react";
import DayTabs from "./DayTabs";
import EmptyState from "./EmptyState";
import ProgramFilters from "./ProgramFilters";
import ProgramTimeline from "./ProgramTimeline";
import { fetchAgenda } from "./agendaApi";
import type { AgendaResponse, TypeFilter } from "./program.types";
import { defaultDayIndex, filterSessions, hasRealSessions } from "./programUtils";

const REFRESH_MS = 60_000;

const messageOf = (err: unknown, fallback: string) =>
  (err instanceof AxiosError ? (err.response?.data as { message?: string } | undefined)?.message : undefined) || fallback;

interface Props {
  /** "Speaker bios": show this speaker in the BIO tab */
  onOpenBio: (bioId: string) => void;
  /** "Presentation": show this presentation in the PRESENTATIONS tab */
  onOpenPresentation: (presentationId: string) => void;
}

function Skeleton() {
  return (
    <div className="mt-6 space-y-4" aria-busy="true" aria-label="Loading the programme">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="grid grid-cols-[56px_14px_1fr] gap-x-2 sm:grid-cols-[80px_16px_1fr] sm:gap-x-3.5">
          <div className="ml-auto mt-3.5 h-4 w-10 animate-pulse rounded bg-slate-200" />
          <div />
          <div className="h-24 animate-pulse rounded-xl border border-[#E4E7E2] bg-white" />
        </div>
      ))}
    </div>
  );
}

/**
 * The conference programme: day tabs, search and type filters, and the day as a timeline.
 * It reads GET /agenda (already limited to this role's sessions), refreshes every minute so "Happening now"
 * and any change stay current.
 */
export default function ProgramView({ onOpenBio, onOpenPresentation }: Props) {
  const [data, setData] = useState<AgendaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // null until a day is chosen: then it is today's day when the event is running, otherwise Day 1
  const [dayChoice, setDayChoice] = useState<number | null>(null);
  const [type, setType] = useState<TypeFilter>("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const refresh = () =>
      fetchAgenda()
        .then((d) => {
          if (!alive) return;
          setData(d);
          setError("");
        })
        .catch((err) => alive && setError(messageOf(err, "Could not load the programme")))
        .finally(() => alive && setLoading(false));

    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  if (loading && !data) return <Skeleton />;

  // Draft, missing or failed: the same quiet message as before
  if (!data || data.status !== "published" || data.days.length === 0) {
    return (
      <EmptyState
        icon={<FileText size={24} />}
        title="Program not available"
        hint={error && !data ? error : "The programme will appear here once it is published."}
      />
    );
  }

  const active = dayChoice !== null && dayChoice < data.days.length ? dayChoice : defaultDayIndex(data);
  const day = data.days[active];
  const shown = filterSessions(day, { type, query });
  const narrowed = type !== "all" || query.trim() !== "";
  const sessionCount = day.sessions.filter((s) => s.type !== "break").length;
  // A day of only breaks (arrival, checkout) is still shown; "no match" is for when a search or filter hides every session
  const anything = shown.length > 0 && (!narrowed || hasRealSessions(shown));

  return (
    <div className="w-full max-w-4xl">
      {/* the day tabs and the filters stay in view while the day scrolls (on a screen wide enough to have its own scroll area) */}
      <div className="bg-[#F7F8F6] pb-3 sm:sticky sm:top-0 sm:z-20">
        <DayTabs
          days={data.days}
          active={active}
          today={data.now.date}
          onChange={(i) => {
            setDayChoice(i);
            setOpenId(null);
          }}
        />
        <ProgramFilters query={query} onQuery={setQuery} type={type} onType={setType} />
      </div>

      {/* the day */}
      <div className="mb-4 mt-3 flex items-end justify-between gap-3">
        <div className="border-l-[3px] border-[#B8973F] pl-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A6D1F]">
            Day {day.dayNumber}
            {day.date === data.now.date ? " · Today" : ""}
          </div>
          <h2 className="mt-0.5 font-serif text-[22px] font-bold leading-tight text-[#2F5D3A] sm:text-2xl">{day.label}</h2>
        </div>
        <span className="shrink-0 pb-0.5 text-xs font-medium text-[#6E7872]">
          {sessionCount} session{sessionCount === 1 ? "" : "s"}
        </span>
      </div>

      {anything ? (
        <ProgramTimeline
          sessions={shown}
          openId={openId}
          onToggle={(id) => setOpenId((cur) => (cur === id ? null : id))}
          onOpenBio={onOpenBio}
          onOpenPresentation={onOpenPresentation}
        />
      ) : (
        <EmptyState
          icon={<SearchX size={36} />}
          title="No sessions match your search."
          hint={narrowed ? "Try a different search or filter." : undefined}
        />
      )}
    </div>
  );
}
