// "Conference Documents" for judges and deputy registrars: the PROGRAM, BIO and PRESENTATION tabs.
// The Program tab is the live agenda (ProgramView). "Speaker bios" and "Presentation" on a session switch to the
// other tabs and point at the right card.

import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { ChevronRight, Download, FileText, Film, History, Image as ImageIcon, Loader2, Play, X } from "lucide-react";
import type { AppDispatch, RootState } from "../../store/store";
import type { AudienceRole } from "../../store/slices/programSlice";
import { fetchCeremonyInfo, type Judge } from "../../store/slices/swearingPreferenceSlice";
import { fetchPresentations, type Presentation } from "../../store/slices/presentationSlice";
import { useConference } from "../../hooks/useConference";
import ProgramView from "./ProgramView";

const TABS = ["PROGRAM", "BIO", "PRESENTATION"] as const;
type Tab = (typeof TABS)[number];

const formatName = (str: string) => {
  if (!str) return "";
  const upperHonors = ["EBS", "OGW", "PHD", "SC", "SCJ", "CBS", "EGH", "FCI", "ARB", "JSC"];
  const mixedHonors: Record<string, string> = { DR: "Dr.", "DR.": "Dr.", RTD: "Rtd", "RTD.": "Rtd.", "H.E": "H.E.", "H.E.": "H.E." };
  return str
    .split(" ")
    .map((word) => {
      const cleanWord = word.toUpperCase().replace(/[^A-Z.]/g, "").replace(/\.$/, "");
      if (upperHonors.includes(cleanWord)) return word.toUpperCase();
      if (mixedHonors[cleanWord] || cleanWord === "RTD") return word.replace(/rtd/i, "Rtd");
      if (cleanWord === "DR") return "Dr.";
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
};

const PresentationCard = ({ pres, highlight }: { pres: Presentation; highlight: boolean }) => {
  const isVideo = pres.fileType === "video";
  return (
    <div
      id={`pres-${pres._id}`}
      className={`flex flex-col gap-4 rounded-3xl border bg-white p-6 shadow-sm transition-all duration-200 hover:border-[#355E3B]/30 hover:shadow-md ${
        highlight ? "border-[#2F5D3A] ring-2 ring-[#2F5D3A]/25" : "border-slate-200"
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="rounded-2xl bg-[#355E3B]/5 p-3 text-[#355E3B]">
          {isVideo ? <Film size={24} /> : pres.fileType === "image" ? <ImageIcon size={24} /> : <FileText size={24} />}
        </div>
        <button
          onClick={() => window.open(pres.downloadUrl, "_blank")}
          className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#8A6D1F] transition-colors hover:text-[#355E3B]"
        >
          {isVideo ? <>Watch <Play size={13} /></> : <>Download <Download size={13} /></>}
        </button>
      </div>
      <div className="flex-1">
        <h3 className="line-clamp-2 font-serif text-base font-bold uppercase leading-tight text-slate-800">{pres.title}</h3>
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-slate-500">{pres.fileType?.toUpperCase() || "DOCUMENT"}</span>
        <span className="text-[9px] text-slate-500">{new Date(pres.createdAt).toLocaleDateString("en-KE")}</span>
      </div>
    </div>
  );
};

const BioModal = ({ data, onClose }: { data: Judge | null; onClose: () => void }) => {
  if (!data) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-slate-900/95 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="relative flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[2.5rem] bg-white shadow-2xl sm:rounded-[2rem] md:flex-row">
        <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 z-[60] rounded-full bg-black/40 p-2.5 text-white transition-transform active:scale-95">
          <X size={20} />
        </button>
        <div className="relative h-[40vh] w-full shrink-0 bg-slate-200 md:h-auto md:w-[45%]">
          <img src={data.imageUrl} className="absolute inset-0 h-full w-full object-cover object-top" alt="" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1a2e1d] via-[#1a2e1d]/20 to-transparent opacity-90" />
          <div className="absolute bottom-0 left-0 w-full p-8">
            <h3 className="font-serif text-2xl font-bold text-white">{formatName(data.name)}</h3>
            <p className="text-[10px] font-black uppercase tracking-widest text-[#C5A059]">{data.title}</p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto bg-white p-8">
          <div className="whitespace-pre-line font-serif text-sm italic leading-relaxed text-slate-600 sm:text-base">{data.description}</div>
        </div>
      </div>
    </div>
  );
};

interface Props {
  /** Where the "Past events" button goes: /judge/past-events or /dr/past-events */
  pastEventsPath: string;
}

export default function ConferenceDocuments({ pastEventsPath }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const userRole = useSelector((state: RootState) => state.auth.user?.role as AudienceRole | undefined);
  const { judges, loading: ceremonyLoading } = useSelector((state: RootState) => state.ceremony);
  const { items: presentations, loading: presLoading } = useSelector((state: RootState) => state.presentations);
  const { title: eventTitle, theme } = useConference();

  const [activeTab, setActiveTab] = useState<Tab>("PROGRAM");
  const [selectedJudge, setSelectedJudge] = useState<Judge | null>(null);
  // The bio or presentation a session pointed at: scrolled to and outlined in its tab
  const [focus, setFocus] = useState<{ bioId?: string; presentationId?: string }>({});
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (userRole === undefined || fetchedRef.current) return;
    fetchedRef.current = true;
    dispatch(fetchCeremonyInfo(userRole));
    dispatch(fetchPresentations());
  }, [dispatch, userRole]);

  // After the tab opens (and the lists have loaded), bring the card into view
  useEffect(() => {
    const id = activeTab === "BIO" && focus.bioId ? `bio-${focus.bioId}` : activeTab === "PRESENTATION" && focus.presentationId ? `pres-${focus.presentationId}` : null;
    if (id) document.getElementById(id)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeTab, focus, judges.length, presentations.length]);

  const showTab = (tab: Tab) => {
    setActiveTab(tab);
    setFocus({});
  };

  const showCeremonyLoading = ceremonyLoading && judges.length === 0;
  const showPresLoading = presLoading && presentations.length === 0;

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col overflow-hidden border-slate-200 bg-white shadow-sm sm:h-[calc(100vh-140px)] sm:rounded-[2.5rem] sm:border">
      <header className="sticky top-0 z-50 shrink-0 border-b border-slate-100 bg-white p-4 sm:relative sm:p-8">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <div className="h-10 w-1.5 rounded-full bg-[#355E3B]" />
            <div className="flex-1">
              <p className="text-[9px] font-black uppercase tracking-[0.3em] text-[#8A6D1F]">Republic of Kenya</p>
              <h1 className="font-serif text-xl font-bold uppercase text-[#355E3B] sm:text-2xl">{eventTitle || "Conference Portal"}</h1>
              {theme && <p className="mt-1 max-w-3xl text-xs italic leading-snug text-slate-600 sm:text-sm">Theme: {theme}</p>}
            </div>
            <Link
              to={pastEventsPath}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-slate-500 hover:border-[#355E3B] hover:text-[#355E3B]"
            >
              <History size={13} /> Past events
            </Link>
          </div>

          <div role="tablist" aria-label="Conference documents" className="flex w-full rounded-2xl bg-slate-100 p-1.5 shadow-inner sm:w-fit">
            {TABS.map((tab) => (
              <button
                key={tab}
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => showTab(tab)}
                className={`flex-1 rounded-xl px-8 py-3 text-[10px] font-black uppercase transition-all duration-300 sm:flex-none ${
                  activeTab === tab ? "bg-white text-[#355E3B] shadow-md" : "text-slate-500"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto bg-[#F7F8F6] p-4 sm:p-10">
        {/* The tabs stay mounted (just hidden) so the programme keeps its place when you come back to it */}
        <div className={activeTab === "PROGRAM" ? "block" : "hidden"}>
          <div className="mx-auto flex max-w-4xl justify-center">
            <ProgramView
              onOpenBio={(bioId) => {
                setActiveTab("BIO");
                setFocus({ bioId });
              }}
              onOpenPresentation={(presentationId) => {
                setActiveTab("PRESENTATION");
                setFocus({ presentationId });
              }}
            />
          </div>
        </div>

        <div className={activeTab === "BIO" ? "block" : "hidden"}>
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {showCeremonyLoading && (
              <div className="col-span-full flex justify-center py-20">
                <Loader2 className="animate-spin text-[#355E3B]" size={32} />
              </div>
            )}
            {!showCeremonyLoading &&
              judges.map((judge) => (
                <div
                  key={judge._id}
                  id={`bio-${judge._id}`}
                  onClick={() => setSelectedJudge(judge)}
                  className={`group flex cursor-pointer items-center gap-5 rounded-3xl border bg-white p-4 shadow-sm transition-all hover:border-[#C5A059] ${
                    focus.bioId === judge._id ? "border-[#2F5D3A] ring-2 ring-[#2F5D3A]/25" : "border-slate-200"
                  }`}
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-slate-100">
                    <img src={judge.imageUrl} className="h-full w-full object-cover" alt="" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-serif text-[14px] font-bold text-[#355E3B]">{formatName(judge.name)}</h3>
                    <p className="mt-0.5 text-[9px] font-black uppercase text-[#8A6D1F]">{judge.title}</p>
                  </div>
                  <ChevronRight size={16} className="text-slate-300 group-hover:text-[#355E3B]" />
                </div>
              ))}
          </div>
        </div>

        <div className={activeTab === "PRESENTATION" ? "block" : "hidden"}>
          <div className="mx-auto max-w-6xl">
            {showPresLoading ? (
              <div className="flex justify-center py-20">
                <Loader2 className="animate-spin text-[#355E3B]" size={32} />
              </div>
            ) : presentations.length === 0 ? (
              <div className="py-20 text-center text-slate-500">No materials available</div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {presentations.map((pres) => (
                  <PresentationCard key={pres._id} pres={pres} highlight={focus.presentationId === pres._id} />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <BioModal data={selectedJudge} onClose={() => setSelectedJudge(null)} />
    </div>
  );
}
