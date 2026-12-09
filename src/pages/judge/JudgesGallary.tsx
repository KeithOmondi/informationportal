import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { History, Loader2, Search } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { fetchGallery, locallyIncrementGalleryDownload, type IGallery } from "../../store/slices/gallerySlice";
import PhotoGrid from "../../components/gallery/PhotoGrid";

type MediaTypeFilter = "all" | "image" | "video";

const JudgeGallery = () => {
  const dispatch = useAppDispatch();
  const { items, loading } = useAppSelector((state) => state.gallery);
  const { pathname } = useLocation();
  const pastEvents = `/${pathname.split("/")[1] || "judge"}/past-events`;

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<MediaTypeFilter>("all");
  const [day, setDay] = useState<number | "all">("all");

  // Fresh on opening, every minute after, and on coming back to the tab
  useEffect(() => {
    const load = () => void dispatch(fetchGallery());
    load();
    const poll = setInterval(load, 60000);
    window.addEventListener("focus", load);
    return () => {
      clearInterval(poll);
      window.removeEventListener("focus", load);
    };
  }, [dispatch]);

  const q = search.trim().toLowerCase();
  const found = useMemo(
    () => items.filter((i) => (filter === "all" || i.resourceType === filter) && (day === "all" || i.eventDay === day) && (i.description || "").toLowerCase().includes(q)),
    [items, filter, day, q],
  );
  const days = useMemo(() => [...new Set(items.map((i) => i.eventDay).filter((d): d is number => !!d))].sort((a, b) => a - b), [items]);
  const videos = items.some((i) => i.resourceType === "video");

  const download = (item: IGallery) => {
    dispatch(locallyIncrementGalleryDownload(item._id));
    // Through the server, which counts the download
    window.open(`${import.meta.env.VITE_API_URL}/gallery/download/${item._id}`, "_blank");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-slate-900">Gallery</h1>
          <p className="mt-1 text-sm text-slate-500">Photos and videos from High Court events.</p>
        </div>
        <Link to={pastEvents} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:border-[#1E4620] hover:text-[#1E4620]">
          <History size={16} /> Past events
        </Link>
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {videos && (
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              {([["all", "All"], ["image", "Photos"], ["video", "Videos"]] as const).map(([key, text]) => (
                <button key={key} type="button" onClick={() => setFilter(key)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${filter === key ? "bg-[#1E4620] text-white" : "text-slate-500"}`}>
                  {text}
                </button>
              ))}
            </div>
          )}
          {days.length > 0 && (
            <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
              {(["all", ...days] as const).map((d) => (
                <button key={d} type="button" onClick={() => setDay(d)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${day === d ? "bg-[#1E4620] text-white" : "text-slate-500"}`}>
                  {d === "all" ? "All days" : `Day ${d}`}
                </button>
              ))}
            </div>
          )}
          <div className="relative min-w-[220px] flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by caption"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#1E4620]" />
          </div>
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-slate-300" size={30} /></div>
      ) : found.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center text-sm text-slate-400">
          {items.length ? "Nothing matches your search." : (
            <>No new photos yet. Earlier ones are under <Link to={pastEvents} className="font-semibold text-[#1E4620] underline">Past events</Link>.</>
          )}
        </div>
      ) : (
        <PhotoGrid items={found} onDownload={download} />
      )}
    </div>
  );
};

export default JudgeGallery;
