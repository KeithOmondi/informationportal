import { useEffect, useState, useMemo } from "react";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { fetchEvents, type IEvent, type EventFilter } from "../../store/slices/eventSlice";
import { MapPin, AlertTriangle, Loader2, AlertCircle, Timer, Calendar, Inbox, X } from "lucide-react";
import DrPageHeader from "../../components/dr/DrPageHeader";

/* ---------------- HELPERS ---------------- */
const getCountdown = (targetDate?: string) => {
  if (!targetDate) return null;
  const total = Date.parse(targetDate) - Date.now();
  if (total <= 0) return null;
  const days = Math.floor(total / (1000 * 60 * 60 * 24));
  const hours = Math.floor((total / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((total / 1000 / 60) % 60);
  if (days > 0) return `Starts in ${days}d ${hours}h`;
  if (hours > 0) return `Starts in ${hours}h ${minutes}m`;
  return `Starts in ${minutes}m`;
};

const formatDate = (dateStr?: string) => {
  if (!dateStr) return "N/A";
  return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

const STATUS: Record<string, { label: string; cls: string }> = {
  ONGOING: { label: "Ongoing", cls: "bg-[#C5A059] text-[#1a3a32]" },
  COMPLETED: { label: "Completed", cls: "bg-slate-600 text-white" },
  CANCELLED: { label: "Cancelled", cls: "bg-rose-600 text-white" },
};
const statusOf = (s?: string) => STATUS[s ?? ""] ?? { label: "Scheduled", cls: "bg-[#355E3B] text-white" };

/** The date block shown beside an event: day and month, or a range */
const DateBlock = ({ start, end }: { start: Date; end: Date }) => {
  const sameDay = start.toDateString() === end.toDateString();
  return (
    <div className="flex h-full min-h-[96px] w-full flex-col items-center justify-center bg-[#355E3B] px-4 py-4 text-center sm:w-28">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#E5CF9A]">{start.toLocaleString("en-GB", { month: "short" })}</p>
      <p className="font-serif text-3xl font-bold text-white">
        {start.getDate()}
        {!sameDay && <span className="text-xl text-[#E5CF9A]">–{end.getDate()}</span>}
      </p>
      <p className="text-xs text-white/60">{start.getFullYear()}</p>
    </div>
  );
};

/* ---------------- ONE EVENT ---------------- */
const EventModal = ({ event, onClose }: { event: IEvent; onClose: () => void }) => {
  const timeLeft = getCountdown(event.startDate);
  const status = statusOf(event.status);

  return (
    <div className="fixed inset-0 z-[140] flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={event.title}
        className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {event.image?.url && (
          <div className="relative h-56 w-full overflow-hidden bg-slate-100 sm:h-64">
            <img src={event.image.url} alt={event.title} className="h-full w-full object-cover" />
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full bg-white/90 p-2 shadow-md transition-colors hover:bg-white"
          aria-label="Close"
        >
          <X size={16} className="text-[#1a3a32]" />
        </button>

        <div className="space-y-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 pr-10">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.cls}`}>{status.label}</span>
            {event.isMandatory && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                <AlertCircle size={12} /> Attendance required
              </span>
            )}
            {timeLeft && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#C5A059]/15 px-2.5 py-0.5 text-xs font-semibold text-[#8A6A2E]">
                <Timer size={12} /> {timeLeft}
              </span>
            )}
          </div>
          <h2 className="font-serif text-2xl font-bold leading-snug text-[#1a3a32]">{event.title}</h2>

          <dl className="grid gap-4 border-y border-slate-100 py-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-400">Starts</dt>
              <dd className="font-medium text-slate-700">{formatDate(event.startDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Ends</dt>
              <dd className="font-medium text-slate-700">{formatDate(event.endDate ?? event.startDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Venue</dt>
              <dd className="flex items-center gap-1 font-medium text-slate-700">
                <MapPin size={14} className="shrink-0 text-[#C5A059]" /> {event.location || "To be confirmed"}
              </dd>
            </div>
          </dl>

          {event.description && <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">{event.description}</p>}

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- PAGE ---------------- */
const DrEvents = () => {
  const dispatch = useAppDispatch();
  const { events = [], loading, error } = useAppSelector((state) => state.events);
  const [filter, setFilter] = useState<EventFilter>("UPCOMING");
  const [selectedEvent, setSelectedEvent] = useState<IEvent | null>(null);

  useEffect(() => {
    const promise = dispatch(fetchEvents({ filter: filter === "ALL" ? undefined : filter }));
    return () => {
      promise.abort();
    };
  }, [dispatch, filter]);

  const categories = useMemo<{ label: string; value: EventFilter }[]>(
    () => [
      { label: "Upcoming", value: "UPCOMING" },
      { label: "Recent", value: "RECENT" },
      { label: "All", value: "ALL" },
    ],
    []
  );

  return (
    <>
      {selectedEvent && <EventModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />}

      <div className="space-y-6">
        <DrPageHeader
          eyebrow="Communications"
          title="Events"
          description="Conferences, meetings and other events for deputy registrars."
          actions={
            <div className="flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm" role="tablist" aria-label="Filter events">
              {categories.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  role="tab"
                  aria-selected={filter === cat.value}
                  onClick={() => setFilter(cat.value)}
                  className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
                    filter === cat.value ? "bg-[#355E3B] text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          }
        />

        {loading && events.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-slate-500">
            <Loader2 className="animate-spin text-[#355E3B]" size={32} />
            <p className="text-sm">Loading events…</p>
          </div>
        ) : error ? (
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-800">
            <AlertTriangle size={22} className="shrink-0" />
            <div>
              <p className="text-sm font-semibold">The events could not be loaded</p>
              <p className="mt-0.5 text-sm">{error}</p>
            </div>
          </div>
        ) : events.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <Inbox size={40} className="text-slate-300" />
            <p className="text-sm font-medium text-slate-600">No events here</p>
            <p className="text-xs text-slate-400">{filter === "UPCOMING" ? "There are no upcoming events at the moment." : "Try another filter."}</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {events.map((event: IEvent) => {
              const timeLeft = getCountdown(event.startDate);
              const start = event.startDate ? new Date(event.startDate) : new Date();
              const end = event.endDate ? new Date(event.endDate) : start;
              const status = statusOf(event.status);

              return (
                <article
                  key={event._id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md sm:flex-row"
                >
                  {event.image?.url ? (
                    <div className="relative h-44 w-full shrink-0 overflow-hidden bg-slate-100 sm:h-auto sm:w-56">
                      <img src={event.image.url} alt={event.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                      <span className="absolute left-3 top-3 rounded-md bg-white/95 px-2 py-1 text-center text-xs font-bold text-[#1a3a32] shadow">
                        {start.toLocaleString("en-GB", { day: "numeric", month: "short" })}
                      </span>
                    </div>
                  ) : (
                    <div className="shrink-0">
                      <DateBlock start={start} end={end} />
                    </div>
                  )}

                  <div className="flex min-w-0 flex-1 flex-col gap-3 p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.cls}`}>{status.label}</span>
                      {event.isMandatory && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                          <AlertCircle size={12} /> Attendance required
                        </span>
                      )}
                      {timeLeft && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#C5A059]/15 px-2.5 py-0.5 text-xs font-semibold text-[#8A6A2E]">
                          <Timer size={12} /> {timeLeft}
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif text-xl font-bold leading-snug text-[#1a3a32]">{event.title}</h3>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <Calendar size={14} className="text-[#C5A059]" />
                        {start.toDateString() === end.toDateString()
                          ? formatDate(event.startDate)
                          : `${formatDate(event.startDate)} – ${formatDate(event.endDate)}`}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <MapPin size={14} className="text-[#C5A059]" /> {event.location || "To be confirmed"}
                      </span>
                    </div>

                    {event.description && <p className="line-clamp-2 text-sm leading-relaxed text-slate-500">{event.description}</p>}

                    <div className="mt-auto flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(event)}
                        className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-[#355E3B] transition hover:bg-slate-50"
                      >
                        View details
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};

export default DrEvents;
