import { useEffect, useMemo, useState } from "react";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { fetchNotices } from "../../store/slices/noticeSlice";
import { fetchEvents } from "../../store/slices/eventSlice";
import { fetchCeremonyInfo } from "../../store/slices/swearingPreferenceSlice";
import { fetchGalleryAdmin } from "../../store/slices/gallerySlice";
import {
  Calendar, MapPin, Loader2, ArrowRight, BellRing, Camera, Book, Lock, PackagePlus,
  AlertCircle, type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { type INotice } from "../../store/slices/noticeSlice";
import { honName } from "../../utils/drName";

/* One figure with a link to its page */
const StatTile = ({
  to, icon: Icon, label, value, note, loading, highlight = false,
}: {
  to: string; icon: LucideIcon; label: string; value: number; note: string; loading?: boolean; highlight?: boolean;
}) => (
  <Link
    to={to}
    className="group flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#355E3B]/30 hover:shadow-md"
  >
    <div className="flex items-center justify-between">
      <span className="text-sm font-medium text-slate-500">{label}</span>
      <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${highlight ? "bg-[#C5A059]/15 text-[#8A6A2E]" : "bg-[#355E3B]/[0.08] text-[#355E3B]"}`}>
        <Icon size={18} />
      </span>
    </div>
    <div className="mt-4">
      {loading ? (
        <Loader2 className="animate-spin text-[#355E3B]" size={24} />
      ) : (
        <p className="text-3xl font-semibold tabular-nums text-[#1a3a32]">{value}</p>
      )}
      <p className={`mt-1 flex items-center gap-1 text-xs ${highlight ? "font-semibold text-[#8A6A2E]" : "text-slate-500"}`}>
        {note}
        <ArrowRight size={12} className="opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
      </p>
    </div>
  </Link>
);

const DrDashboard = () => {
  const dispatch = useAppDispatch();
  const [initialLoadDone, setInitialLoadDone] = useState(false);

  const { user } = useAppSelector((state) => state.auth);
  const { notices, loading: noticesLoading } = useAppSelector((state) => state.notices);
  const { events, loading: eventsLoading } = useAppSelector((state) => state.events);
  const { judges, presentations, loading: ceremonyLoading } = useAppSelector((state) => state.ceremony);
  const { items: galleryItems, loading: galleryLoading } = useAppSelector((state) => state.gallery);
  const galleryCount = galleryItems?.length || 0;

  /* -------------------- DATA -------------------- */
  useEffect(() => {
    const fetchData = async () => {
      try {
        await Promise.all([
          dispatch(fetchNotices(undefined)),
          dispatch(fetchEvents({ filter: "ALL" })),
          dispatch(fetchCeremonyInfo()),
          dispatch(fetchGalleryAdmin()),
        ]);
      } finally {
        setInitialLoadDone(true);
      }
    };
    fetchData();

    const refreshInterval = setInterval(() => {
      dispatch(fetchNotices(undefined));
      dispatch(fetchEvents({ filter: "ALL" }));
      dispatch(fetchCeremonyInfo());
      dispatch(fetchGalleryAdmin());
    }, 60000);
    return () => clearInterval(refreshInterval);
  }, [dispatch]);

  const showNoticesLoading = noticesLoading && notices.length === 0;
  const showEventsLoading = eventsLoading && events.length === 0;
  const showCeremonyLoading = ceremonyLoading && (judges?.length || 0) === 0;
  const showGalleryLoading = galleryLoading && galleryCount === 0;

  const lastLogin = useMemo(() => {
    if (!user?.lastLogin) return null;
    return new Date(user.lastLogin).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }, [user?.lastLogin]);

  const activeNotices = useMemo(() => {
    if (!notices) return [];
    const now = Date.now();
    return notices.filter((notice: INotice) => {
      const forDr = notice.targetAudience === "DR" || notice.targetAudience === "ALL";
      if (!notice.isActive || !forDr) return false;
      if (!notice.expiryDate) return true;
      return new Date(notice.expiryDate).getTime() >= now;
    });
  }, [notices]);

  const urgentNoticesCount = useMemo(() => activeNotices.filter((n) => n.priority === "URGENT").length, [activeNotices]);

  const sortedNotices = useMemo(
    () =>
      [...activeNotices]
        .sort((a, b) => {
          if (a.priority === "URGENT" && b.priority !== "URGENT") return -1;
          if (a.priority !== "URGENT" && b.priority === "URGENT") return 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        })
        .slice(0, 5),
    [activeNotices],
  );

  const displayEvent = useMemo(() => {
    if (!events || events.length === 0) return null;
    const ongoing = events.find((e) => e.status === "ONGOING");
    if (ongoing) return ongoing;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const valid = events.filter((e) => new Date(e.endDate) >= startOfToday);
    return [...valid].sort((a, b) => {
      if (a.isMandatory && !b.isMandatory) return -1;
      if (!a.isMandatory && b.isMandatory) return 1;
      return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
    })[0] ?? null;
  }, [events]);

  const upcomingCount = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return events.filter((e) => new Date(e.endDate) >= startOfToday).length;
  }, [events]);

  const isOngoing = displayEvent?.status === "ONGOING";
  const startDate = displayEvent ? new Date(displayEvent.startDate) : null;
  const endDate = displayEvent ? new Date(displayEvent.endDate) : null;
  const isMultiDay = startDate && endDate && startDate.toDateString() !== endDate.toDateString();
  const conferenceFiles = (judges?.length || 0) + (presentations?.length || 0);
  const longDate = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const shortDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  if (!initialLoadDone && (showEventsLoading || showNoticesLoading)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="animate-spin text-[#355E3B]" size={32} />
        <p className="text-sm">Loading your dashboard…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* WELCOME */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1a3a32] via-[#244a35] to-[#355E3B] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border border-[#C5A059]/20" />
        <div className="pointer-events-none absolute -right-4 top-10 h-40 w-40 rounded-full border border-[#C5A059]/10" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#E5CF9A]">{longDate(new Date())}</p>
            <h1 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">Welcome, {honName(user?.name)}</h1>
            <p className="mt-2 max-w-xl text-sm text-white/70">
              Transforming court registries: enhancing efficiency, accountability and service delivery.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white/10 px-3 py-1.5 text-white/80 ring-1 ring-white/15">Deputy Registrar</span>
            {lastLogin && <span className="rounded-full bg-white/10 px-3 py-1.5 text-white/80 ring-1 ring-white/15">Last signed in {lastLogin}</span>}
          </div>
        </div>
      </section>

      {/* FIGURES */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile
          to="/dr/notice" icon={BellRing} label="Notices" value={activeNotices.length}
          note={urgentNoticesCount > 0 ? `${urgentNoticesCount} urgent` : "Open notice board"}
          loading={showNoticesLoading} highlight={urgentNoticesCount > 0}
        />
        <StatTile to="/dr/events" icon={Calendar} label="Upcoming events" value={upcomingCount} note="Open events" loading={showEventsLoading} />
        <StatTile to="/dr/programme" icon={Book} label="Conference files" value={conferenceFiles} note="Programme, bios and slides" loading={showCeremonyLoading} />
        <StatTile to="/dr/gallery" icon={Camera} label="Gallery" value={galleryCount} note="Photos and videos" loading={showGalleryLoading} />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* NEXT EVENT */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[#1a3a32]">
              <Calendar size={18} className="text-[#C5A059]" />
              {isOngoing ? "Happening now" : "Next event"}
            </h2>
            <Link to="/dr/events" className="flex items-center gap-1 text-sm font-medium text-[#355E3B] hover:text-[#1a3a32]">
              All events <ArrowRight size={14} />
            </Link>
          </div>

          <div className="flex-1 p-5 sm:p-6">
            {showEventsLoading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                <Loader2 className="animate-spin" size={18} /> Loading events…
              </div>
            ) : displayEvent && startDate && endDate ? (
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                <div className={`w-full shrink-0 rounded-xl px-5 py-4 text-center sm:w-36 ${isOngoing ? "bg-[#7a1f1f]" : "bg-[#355E3B]"}`}>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#E5CF9A]">
                    {startDate.toLocaleString("en-GB", { month: "short" })}
                  </p>
                  <p className="font-serif text-4xl font-bold text-white">
                    {startDate.getDate()}
                    {isMultiDay && <span className="text-2xl text-[#E5CF9A]">–{endDate.getDate()}</span>}
                  </p>
                  <p className="mt-1 text-xs text-white/60">{startDate.getFullYear()}</p>
                </div>
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {isOngoing && <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">Ongoing</span>}
                    {displayEvent.isMandatory && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                        <AlertCircle size={12} /> Attendance required
                      </span>
                    )}
                  </div>
                  <h3 className="font-serif text-xl font-bold leading-snug text-[#1a3a32]">{displayEvent.title}</h3>
                  <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-slate-400">Dates</dt>
                      <dd className="font-medium text-slate-700">{isMultiDay ? `${shortDate(startDate)} – ${shortDate(endDate)}` : shortDate(startDate)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-400">Venue</dt>
                      <dd className="flex items-center gap-1 font-medium text-slate-700">
                        <MapPin size={14} className="shrink-0 text-[#C5A059]" /> {displayEvent.location || "To be confirmed"}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 py-12 text-center">
                <Calendar className="text-slate-300" size={32} />
                <p className="text-sm text-slate-500">No upcoming events at the moment.</p>
              </div>
            )}
          </div>

          {/* SHORTCUTS */}
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 p-5 sm:grid-cols-3 sm:p-6 lg:grid-cols-1 xl:grid-cols-3">
            {[
              { to: "/dr/requests", icon: PackagePlus, title: "Requests", sub: "Folders, registers, furniture" },
              { to: "/dr/programme", icon: Book, title: "Conference documents", sub: `${presentations?.length || 0} presentation${(presentations?.length || 0) === 1 ? "" : "s"}` },
              { to: "/dr/view-documents", icon: Lock, title: "Confidential", sub: "Read-only correspondence" },
            ].map(({ to, icon: Icon, title, sub }) => (
              <Link key={to} to={to} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 transition hover:border-[#355E3B]/30 hover:bg-slate-50">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#355E3B] text-[#E5CF9A]"><Icon size={16} /></span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-snug text-[#1a3a32]">{title}</span>
                  <span className="block text-xs text-slate-500">{sub}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* RECENT NOTICES */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[#1a3a32]">
              <BellRing size={18} className="text-[#C5A059]" /> Recent notices
            </h2>
          </div>
          <ul className="flex-1 divide-y divide-slate-100">
            {sortedNotices.length > 0 ? (
              sortedNotices.map((notice) => (
                <li key={notice._id}>
                  <Link to="/dr/notice" className="block px-5 py-3.5 transition-colors hover:bg-slate-50">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-800">{notice.title}</p>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-400">{shortDate(new Date(notice.createdAt))}</span>
                      {notice.priority === "URGENT" && (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">Urgent</span>
                      )}
                    </div>
                  </Link>
                </li>
              ))
            ) : (
              <li className="px-5 py-12 text-center text-sm text-slate-500">
                {noticesLoading ? "Loading notices…" : "No notices for now."}
              </li>
            )}
          </ul>
          <Link to="/dr/notice" className="flex items-center justify-center gap-1 border-t border-slate-100 px-5 py-3.5 text-sm font-medium text-[#355E3B] hover:bg-slate-50">
            Open notice board <ArrowRight size={14} />
          </Link>
        </div>
      </section>
    </div>
  );
};

export default DrDashboard;
