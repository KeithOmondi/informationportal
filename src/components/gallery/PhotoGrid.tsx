// Photos and videos in albums (by caption), as small squares; tapping one opens it full screen with arrows.
// Small copies are asked of Cloudinary, so a long gallery does not download every full-size file.
//
// The same component is in client/src/jconference/components/PhotoGrid.tsx.

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronLeft, ChevronRight, Download, Play, X } from "lucide-react";
import { albumOf } from "./albumOf";

export interface Photo {
  _id: string;
  url: string;
  description?: string;
  resourceType: "image" | "video";
  /** The day of the event it belongs to (1 = first day) */
  eventDay?: number | null;
  createdAt: string;
}

/** Photos of a day go under "Day 1", "Day 2" ...; the others under their caption. */
const byDay = (p: Photo) => (p.eventDay ? `Day ${p.eventDay}` : albumOf(p));
const dayNumber = (name: string) => /^Day (\d+)$/.exec(name)?.[1];

const sized = (url: string, transform: string) => url.replace("/upload/", `/upload/${transform}/`);
const thumb = (p: Photo) =>
  p.resourceType === "video"
    ? sized(p.url, "so_0,c_fill,w_500,h_500,q_auto").replace(/\.[a-z0-9]+$/i, ".jpg")
    : sized(p.url, "c_fill,g_auto,w_500,h_500,q_auto,f_auto");

interface Props<T extends Photo> {
  items: T[];
  /** The heading each item goes under; its caption when not given */
  groupBy?: (item: T) => string;
  /** A small label on the picture, e.g. who sees it */
  badge?: (item: T) => string;
  onDownload?: (item: T) => void;
  /** Give both to let pictures be ticked */
  selected?: Set<string>;
  onSelect?: (ids: string[], on: boolean) => void;
}

export default function PhotoGrid<T extends Photo>({ items, groupBy = byDay, badge, onDownload, selected, onSelect }: Props<T>) {
  const [open, setOpen] = useState<string | null>(null);

  const albums = useMemo(() => {
    const map = new Map<string, { name: string; items: T[] }>();
    for (const item of items) {
      const name = groupBy(item);
      const key = name.toLowerCase();
      if (!map.has(key)) map.set(key, { name, items: [] });
      map.get(key)!.items.push(item);
    }
    // The days come first, in order; the rest keep their order
    const rank = (name: string) => Number(dayNumber(name) ?? Infinity);
    return [...map.values()].sort((a, b) => (rank(a.name) === rank(b.name) ? 0 : rank(a.name) < rank(b.name) ? -1 : 1));
  }, [items, groupBy]);

  // The arrows follow the order on the page
  const order = useMemo(() => albums.flatMap((a) => a.items), [albums]);
  const at = order.findIndex((p) => p._id === open);
  const current = at >= 0 ? order[at] : null;

  const step = useCallback(
    (by: number) => {
      const next = order[(at + by + order.length) % order.length];
      if (next) setOpen(next._id);
    },
    [order, at],
  );

  useEffect(() => {
    if (!current) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [current, step]);

  const [touchX, setTouchX] = useState<number | null>(null);
  const arrow = "absolute top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/25";

  return (
    <div className="space-y-8">
      {albums.map((album) => {
        const allOn = !!selected && album.items.every((p) => selected.has(p._id));
        return (
          <section key={album.name.toLowerCase()}>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2">
              <h2 className="font-serif text-base font-bold text-slate-800">
                {album.name} <span className="ml-1 font-sans text-xs font-normal text-slate-400">{album.items.length}</span>
              </h2>
              {onSelect && (
                <button type="button" onClick={() => onSelect(album.items.map((p) => p._id), !allOn)} className="text-xs font-semibold text-[#1E4620] hover:underline">
                  {allOn ? "Clear" : "Select all"}
                </button>
              )}
            </div>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {album.items.map((p, i) => {
                const on = !!selected?.has(p._id);
                return (
                  <li key={p._id} className={`relative aspect-square overflow-hidden rounded-xl bg-slate-200 ${on ? "ring-4 ring-[#1E4620]" : ""}`}>
                    <button type="button" onClick={() => setOpen(p._id)} aria-label={`Open ${album.name}, ${i + 1}`} className="group block h-full w-full">
                      <img src={thumb(p)} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                      {p.resourceType === "video" && (
                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="rounded-full bg-black/50 p-3 text-white"><Play size={18} className="fill-white" /></span>
                        </span>
                      )}
                    </button>
                    {onSelect && (
                      <button type="button" onClick={() => onSelect([p._id], !on)} aria-pressed={on} aria-label={on ? "Unselect" : "Select"}
                        className={`absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-md border-2 ${on ? "border-[#1E4620] bg-[#1E4620] text-white" : "border-white bg-black/30 text-transparent"}`}>
                        <Check size={14} />
                      </button>
                    )}
                    {badge && <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">{badge(p)}</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {current &&
        createPortal(
          <div className="fixed inset-0 z-[300] flex flex-col bg-black/95" role="dialog" aria-modal="true" aria-label={albumOf(current)}>
            <div className="flex items-center gap-3 px-4 py-3 text-white">
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-sm font-bold md:text-base">{current.description || "Photo"}</p>
                <p className="text-xs text-white/60">
                  {at + 1} of {order.length} · {new Date(current.createdAt).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              </div>
              {onDownload && (
                <button type="button" onClick={() => onDownload(current)} className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20">
                  <Download size={16} /> Download
                </button>
              )}
              <button type="button" autoFocus onClick={() => setOpen(null)} aria-label="Close" className="rounded-lg bg-white/10 p-2 hover:bg-white/20">
                <X size={18} />
              </button>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center p-3"
              onTouchStart={(e) => setTouchX(e.touches[0]?.clientX ?? null)}
              onTouchEnd={(e) => {
                const dx = (e.changedTouches[0]?.clientX ?? 0) - (touchX ?? 0);
                if (touchX !== null && Math.abs(dx) > 60) step(dx > 0 ? -1 : 1);
                setTouchX(null);
              }}>
              {current.resourceType === "video" ? (
                <video key={current._id} src={current.url} controls autoPlay playsInline className="max-h-full max-w-full" />
              ) : (
                <img key={current._id} src={sized(current.url, "c_limit,w_1600,h_1600,q_auto,f_auto")} alt={current.description || "Photo"} className="max-h-full max-w-full object-contain" />
              )}
              {order.length > 1 && (
                <>
                  <button type="button" onClick={() => step(-1)} aria-label="Previous" className={`left-3 ${arrow}`}><ChevronLeft size={22} /></button>
                  <button type="button" onClick={() => step(1)} aria-label="Next" className={`right-3 ${arrow}`}><ChevronRight size={22} /></button>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
