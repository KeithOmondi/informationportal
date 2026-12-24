import { useEffect, useState, useMemo } from "react";
import { Download, Search, AlertCircle, Calendar, User, Inbox, X, Maximize2 } from "lucide-react";
import debounce from "lodash/debounce";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import ReadMarker from "../../components/shared/ReadMarker";
import DrPageHeader from "../../components/dr/DrPageHeader";
import { fetchNotices, downloadNotice, type NoticePriority, type INotice } from "../../store/slices/noticeSlice";

/* ================= TYPES ================= */
interface FetchNoticesParams {
  priority?: NoticePriority;
  search?: string;
}

type FilterType = "ALL" | NoticePriority;

const LABELS: Record<string, string> = { ALL: "All", NORMAL: "Normal", URGENT: "Urgent" };

const postedOn = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const DrNotices = () => {
  const dispatch = useAppDispatch();
  const { notices, loading } = useAppSelector((state) => state.notices);
  const { user } = useAppSelector((state) => state.auth);

  const [filter, setFilter] = useState<FilterType>("ALL");
  const [search, setSearch] = useState("");
  const [selectedNotice, setSelectedNotice] = useState<INotice | null>(null);

  const categories: FilterType[] = ["ALL", "NORMAL", "URGENT"];

  /** Waits for typing to pause before asking the server */
  const debouncedFetch = useMemo(
    () =>
      debounce((currentFilter: FilterType, currentSearch: string) => {
        const params: FetchNoticesParams = {};
        if (currentFilter !== "ALL") params.priority = currentFilter;
        if (currentSearch) params.search = currentSearch;
        dispatch(fetchNotices(params));
      }, 500),
    [dispatch]
  );

  useEffect(() => {
    debouncedFetch(filter, search);
    return () => debouncedFetch.cancel();
  }, [filter, search, debouncedFetch]);

  const formatFileSize = (size?: number) => {
    if (!size) return "Download";
    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  };

  /** Notice text: a blank line is a gap, a line starting with -, * or • is a bullet */
  const renderFormattedDescription = (text: string, isModal: boolean = false) =>
    text.split("\n").map((line, i) => {
      const trimmedLine = line.trim();
      if (!trimmedLine) return <div key={i} className="h-3" />;
      const isBullet = ["-", "*", "•"].some((char) => trimmedLine.startsWith(char));
      if (isBullet) {
        return (
          <li key={i} className={`mb-1 ml-5 list-disc pl-1 text-slate-600 ${isModal ? "text-base" : "text-sm"}`}>
            {trimmedLine.substring(1).trim()}
          </li>
        );
      }
      return (
        <p key={i} className={`mb-2 leading-relaxed text-slate-600 ${isModal ? "text-base" : "text-sm"}`}>
          {line}
        </p>
      );
    });

  return (
    <div className="space-y-6">
      <DrPageHeader
        eyebrow="Communications"
        title="Notice board"
        description="Notices from the Office of the Registrar for deputy registrars."
      />

      {/* FILTER + SEARCH */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm" role="tablist" aria-label="Filter notices">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={filter === cat}
              onClick={() => setFilter(cat)}
              className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors sm:flex-none ${
                filter === cat ? "bg-[#355E3B] text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {LABELS[cat] ?? cat}
            </button>
          ))}
        </div>

        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notices"
            aria-label="Search notices"
            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-11 pr-4 text-sm shadow-sm outline-none transition focus:border-[#355E3B] focus:ring-2 focus:ring-[#355E3B]/15"
          />
        </div>
      </div>

      {/* LISTING */}
      <div className="space-y-4">
        {loading && notices.length === 0 ? (
          <div className="py-24">
            <LoaderIcon />
          </div>
        ) : notices.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <Inbox className="text-slate-300" size={40} />
            <p className="text-sm font-medium text-slate-600">No notices found</p>
            <p className="text-xs text-slate-400">
              {search || filter !== "ALL" ? "Try another filter or search." : "New notices will appear here."}
            </p>
          </div>
        ) : (
          notices.map((notice) => {
            const isRead = notice.readBy?.includes(user?._id || "");
            const isUrgent = notice.priority === "URGENT";
            const hasFile = !!notice.attachments && notice.attachments.length > 0;

            return (
              <article
                key={notice._id}
                className={`relative overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-md ${
                  isUrgent ? "border-rose-200" : "border-slate-200"
                }`}
              >
                <span className={`absolute inset-y-0 left-0 w-1 ${isUrgent ? "bg-rose-500" : isRead ? "bg-slate-200" : "bg-[#C5A059]"}`} />
                <div className="p-5 pl-6 sm:p-6 sm:pl-7">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    {isUrgent ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                        <AlertCircle size={12} /> Urgent
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#355E3B]/[0.08] px-2.5 py-0.5 text-xs font-semibold text-[#355E3B]">Notice</span>
                    )}
                    {!isRead && (
                      <span className="rounded-full bg-[#C5A059]/15 px-2.5 py-0.5 text-xs font-semibold text-[#8A6A2E]">New</span>
                    )}
                  </div>

                  <h3 className={`font-serif text-lg font-bold leading-snug sm:text-xl ${isRead ? "text-slate-700" : "text-[#1a3a32]"}`}>
                    {notice.title}
                  </h3>

                  <div className="mt-2 line-clamp-3 max-w-4xl overflow-hidden">{renderFormattedDescription(notice.description)}</div>

                  <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <Calendar size={14} className="text-[#C5A059]" /> {postedOn(notice.createdAt)}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <User size={14} className="text-[#C5A059]" /> {notice.createdBy?.name || "Office of the Registrar"}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedNotice(notice)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#355E3B] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#2a4b2f] sm:flex-none"
                      >
                        <Maximize2 size={14} /> Read notice
                      </button>
                      {hasFile && (
                        <button
                          type="button"
                          onClick={() => dispatch(downloadNotice(notice._id))}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                          title="Download the attachment"
                        >
                          <Download size={14} /> {formatFileSize(notice.attachments?.[0]?.fileSize)}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* ONE NOTICE */}
      {selectedNotice && (
        <div
          className="fixed inset-0 z-[140] flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setSelectedNotice(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedNotice.title}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
              <div className="min-w-0">
                {selectedNotice.priority === "URGENT" && (
                  <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                    <AlertCircle size={12} /> Urgent
                  </span>
                )}
                <h2 className="font-serif text-xl font-bold leading-snug text-[#1a3a32] sm:text-2xl">{selectedNotice.title}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Posted {postedOn(selectedNotice.createdAt)} · {selectedNotice.createdBy?.name || "Office of the Registrar"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100"
                aria-label="Close"
              >
                <X size={22} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {renderFormattedDescription(selectedNotice.description, true)}
              <ReadMarker noticeId={selectedNotice._id} readBy={selectedNotice.readBy} />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4">
              {selectedNotice.attachments && selectedNotice.attachments.length > 0 && (
                <button
                  type="button"
                  onClick={() => dispatch(downloadNotice(selectedNotice._id))}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#355E3B] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2a4b2f]"
                >
                  <Download size={16} /> Download attachment
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const LoaderIcon = () => (
  <div className="flex flex-col items-center gap-3 text-slate-500">
    <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-[#355E3B]/15 border-t-[#355E3B]" />
    <p className="text-sm">Loading notices…</p>
  </div>
);

export default DrNotices;
