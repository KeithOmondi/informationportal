import { useCallback, useEffect, useState } from "react";
import DocumentViewer from "../../components/program/DocumentViewer";
import { Link, useLocation } from "react-router-dom";
import { AxiosError } from "axios";
import { ArrowLeft, ChevronRight, Download, FileText, Loader2 } from "lucide-react";
import PhotoGrid, { type Photo } from "../../components/gallery/PhotoGrid";
import { api } from "../../api/axios";

interface PastEventRow {
  id: string;
  title: string;
  theme?: string;
  endedAt: string;
  programs: number;
  bios: number;
  presentations: number;
  photos?: number;
}
interface Activity {
  _id?: string;
  time?: string;
  activity?: string;
  facilitator?: string;
  session_chair?: string;
}
interface Day {
  _id?: string;
  day?: number | string;
  date?: string;
  activities?: Activity[];
}
interface PastDetail {
  event: { id: string; title: string; theme?: string; endedAt: string };
  programs: { id: string; theme: string | null; targetAudience: string; schedule: Day[] }[];
  bios: { id: string; name: string; title: string; description: string; imageUrl: string; profileUrl?: string | null }[];
  presentations: { id: string; title: string; fileType: string | null; url: string; createdAt: string }[];
  photos?: Photo[];
}

const TABS = ["PROGRAM", "BIO", "PRESENTATIONS", "PHOTOS"] as const;

/** "2 bios, 40 photos": only what the event holds */
const holds = (e: PastEventRow) =>
  ([[e.programs, "programme"], [e.bios, "bio"], [e.presentations, "presentation"], [e.photos ?? 0, "photo"]] as const)
    .filter(([n]) => n > 0)
    .map(([n, word]) => `${n} ${word}${n === 1 ? "" : "s"}`)
    .join(", ");
const messageOf = (err: unknown, fallback: string) =>
  (err instanceof AxiosError ? (err.response?.data as { message?: string } | undefined)?.message : undefined) || fallback;
const dateOf = (iso: string) => new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" });

// Through the server, which counts the download
const downloadPhoto = (p: Photo) => window.open(`${import.meta.env.VITE_API_URL}/gallery/download/${p._id}`, "_blank");

/** Events that are over: read-only, for judges, deputy registrars and the super admin. */
export default function PastEvents() {
  const { pathname } = useLocation();
  const home = `/${pathname.split("/")[1] || "judge"}`;

  const [events, setEvents] = useState<PastEventRow[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PastDetail | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("PROGRAM");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState<{ title: string; url: string; downloadUrl: string } | null>(null);
  const closeProfile = useCallback(() => setProfile(null), []);

  useEffect(() => {
    api
      .get<{ events: PastEventRow[] }>("/conference/past")
      .then((res) => setEvents(res.data.events))
      .catch((err) => setError(messageOf(err, "Could not load past events")));
  }, []);

  const open = async (id: string) => {
    setOpenId(id);
    setDetail(null);
    setTab("PROGRAM");
    setLoading(true);
    setError("");
    try {
      const res = await api.get<PastDetail>(`/conference/past/${id}`);
      setDetail(res.data);
      // An event that kept only photos opens on them
      if (res.data.photos?.length && !res.data.programs.length && !res.data.bios.length && !res.data.presentations.length) setTab("PHOTOS");
    } catch (err) {
      setError(messageOf(err, "Could not load this event"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-8">
      <Link to={openId ? "#" : home} onClick={(e) => { if (openId) { e.preventDefault(); setOpenId(null); setDetail(null); } }} className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-[#355E3B]">
        <ArrowLeft size={13} /> {openId ? "All past events" : "Back"}
      </Link>

      <h1 className="mt-4 font-serif text-2xl font-bold uppercase text-[#355E3B]">{detail && openId ? detail.event.title : "Past events"}</h1>
      {detail && openId && detail.event.theme && <p className="mt-1 text-sm italic text-slate-600">Theme: {detail.event.theme}</p>}
      {detail && openId && <p className="mt-1 text-xs text-slate-400">Moved to past events on {dateOf(detail.event.endedAt)}</p>}

      {error && <p className="mt-4 text-sm font-semibold text-red-600">{error}</p>}

      {!openId && (
        <div className="mt-6 space-y-3">
          {events === null && !error && <Loader2 className="animate-spin text-[#355E3B]" />}
          {events?.length === 0 && <p className="py-16 text-center text-sm text-slate-400">No past events yet.</p>}
          {events?.map((e) => (
            <button
              key={e.id}
              onClick={() => open(e.id)}
              className="flex w-full items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all hover:border-[#C5A059]"
            >
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-serif text-base font-bold uppercase text-[#355E3B]">{e.title}</h2>
                {e.theme && <p className="mt-0.5 truncate text-xs italic text-slate-500">{e.theme}</p>}
                <p className="mt-1 text-xs text-slate-400">
                  {dateOf(e.endedAt)}{holds(e) && ` · ${holds(e)}`}
                </p>
              </div>
              <ChevronRight size={16} className="shrink-0 text-slate-300" />
            </button>
          ))}
        </div>
      )}

      {openId && (
        <div className="mt-6">
          <div className="grid w-full grid-cols-2 rounded-2xl bg-slate-100 p-1.5 shadow-inner sm:flex sm:w-fit">
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 rounded-xl px-2 sm:px-6 py-2.5 text-[10px] font-black uppercase transition-all sm:flex-none ${tab === t ? "bg-white text-[#355E3B] shadow-md" : "text-slate-500"}`}
              >
                {t}
              </button>
            ))}
          </div>

          {loading && <Loader2 className="mt-8 animate-spin text-[#355E3B]" />}

          {detail && tab === "PROGRAM" && (
            <div className="mt-6 space-y-6">
              {detail.programs.length === 0 && <p className="py-12 text-center text-sm text-slate-400">No programme was kept for this event.</p>}
              {detail.programs.slice(0, 1).map((p) => (
                <div key={p.id} className="space-y-5">
                  {p.theme && <p className="text-sm italic text-slate-500">{p.theme}</p>}
                  {p.schedule.map((d, i) => (
                    <div key={d._id ?? i} className="rounded-2xl border border-slate-200 bg-white p-5">
                      <h3 className="font-serif text-sm font-bold uppercase text-[#355E3B]">
                        Day {d.day ?? i + 1}
                        {d.date && <span className="ml-2 text-[10px] font-black tracking-widest text-[#C5A059]">{dateOf(d.date)}</span>}
                      </h3>
                      <div className="mt-3 divide-y divide-slate-100">
                        {(d.activities ?? []).map((a, j) => (
                          <div key={a._id ?? j} className="flex gap-4 py-2.5">
                            <span className="w-28 shrink-0 font-mono text-[11px] font-bold text-[#355E3B]">{a.time}</span>
                            <div className="min-w-0 text-sm">
                              <p className="font-semibold uppercase text-slate-800">{a.activity}</p>
                              {a.facilitator && <p className="mt-0.5 whitespace-pre-line text-xs italic text-[#355E3B]">{a.facilitator}</p>}
                              {a.session_chair && <p className="mt-0.5 text-[10px] font-black uppercase tracking-wide text-[#C5A059]">Moderator: {a.session_chair}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {detail && tab === "BIO" && (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {detail.bios.length === 0 && <p className="col-span-full py-12 text-center text-sm text-slate-400">No bios were kept for this event.</p>}
              {detail.bios.map((b) => (
                <details key={b.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <summary className="flex cursor-pointer items-center gap-4">
                    <img src={b.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-2xl border border-slate-100 object-cover object-top" />
                    <span className="min-w-0">
                      <span className="block truncate font-serif text-sm font-bold text-[#355E3B]">{b.name}</span>
                      <span className="block text-[9px] font-black uppercase text-[#C5A059]">{b.title}</span>
                    </span>
                  </summary>
                  <p className="mt-4 whitespace-pre-line font-serif text-sm italic leading-relaxed text-slate-600">{b.description}</p>
                  {b.profileUrl && (
                    <button type="button" className="mt-3 rounded-lg bg-[#355E3B] px-4 py-2 text-xs font-bold text-white"
                      onClick={() => setProfile({ title: `${b.name}: full profile`, url: b.profileUrl!, downloadUrl: b.profileUrl!.replace("/upload/", "/upload/fl_attachment/") })}>
                      Read full profile
                    </button>
                  )}
                </details>
              ))}
            </div>
          )}

          {profile && <DocumentViewer doc={profile} onClose={closeProfile} />}

          {detail && tab === "PHOTOS" && (
            <div className="mt-6">
              {!detail.photos?.length ? (
                <p className="py-12 text-center text-sm text-slate-400">No photos were kept for this event.</p>
              ) : (
                <PhotoGrid items={detail.photos} onDownload={downloadPhoto} />
              )}
            </div>
          )}

          {detail && tab === "PRESENTATIONS" && (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {detail.presentations.length === 0 && <p className="col-span-full py-12 text-center text-sm text-slate-400">No presentations were kept for this event.</p>}
              {detail.presentations.map((p) => (
                <a
                  key={p.id}
                  href={p.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-[#355E3B]/40"
                >
                  <span className="rounded-xl bg-[#355E3B]/5 p-3 text-[#355E3B]"><FileText size={20} /></span>
                  <span className="min-w-0 flex-1 truncate font-serif text-sm font-bold uppercase text-slate-800">{p.title}</span>
                  <Download size={14} className="shrink-0 text-[#C5A059]" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
