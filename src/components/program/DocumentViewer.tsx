// Reads a document inside the portal. A PDF is shown page by page as pictures (Cloudinary draws them), so it
// works the same on phones, where browsers will not show a PDF inside a page. Downloading stays optional.
//
// The same viewer is in client/src/jconference/components/DocumentViewer.tsx (facilitators' page).

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Loader2, X, ZoomIn, ZoomOut } from "lucide-react";

export interface ViewableDoc {
  title: string;
  /** The stored file, or its download link: either will do */
  url: string;
  downloadUrl?: string;
  fileName?: string | null;
}

/** The link that shows the file, not the one that forces a download */
const shown = (url: string) => url.replace("/fl_attachment/", "/").split("?")[0]!;

const kindOf = (doc: ViewableDoc): "pdf" | "image" | "video" | "other" => {
  const ext = (shown(doc.url).match(/\.([a-z0-9]+)$/i)?.[1] ?? doc.fileName?.split(".").pop() ?? "").toLowerCase();
  if (ext === "pdf") return shown(doc.url).includes("/image/upload/") ? "pdf" : "other";
  if (["jpg", "jpeg", "png", "webp", "gif", "svg"].includes(ext)) return "image";
  if (["mp4", "webm", "mov", "mpeg"].includes(ext)) return "video";
  return "other";
};

const pageUrl = (url: string, n: number, width = 1400) =>
  shown(url).replace("/upload/", `/upload/pg_${n},w_${width},q_auto/`).replace(/\.pdf$/i, ".jpg");

/** Asks for a page far past the end: the answer says how many there are */
const countPages = async (url: string): Promise<number> => {
  const res = await fetch(pageUrl(url, 100000, 20), { method: "HEAD" });
  const total = Number(res.headers.get("x-cld-error")?.match(/only has (\d+) page/i)?.[1]);
  if (!total) throw new Error("no page count");
  return total;
};

function Page({ url, n, width }: { url: string; n: number; width: number }) {
  const [state, setState] = useState<"loading" | "done" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  return (
    <div id={`doc-page-${n}`} className="relative mx-auto bg-white shadow-lg" style={{ width: `${width}%`, maxWidth: `${(width / 100) * 48}rem`, aspectRatio: state === "done" ? undefined : "1 / 1.414" }}>
      {state !== "failed" && (
        <img key={attempt} src={pageUrl(url, n)} alt={`Page ${n}`} loading="lazy" className="block h-auto w-full"
          style={{ opacity: state === "done" ? 1 : 0 }} onLoad={() => setState("done")} onError={() => setState("failed")} />
      )}
      {state !== "done" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
          {state === "failed" ? (
            <>
              Page {n} could not be loaded.
              <button type="button" onClick={() => { setAttempt((a) => a + 1); setState("loading"); }} className="rounded-lg border border-slate-200 px-3 py-1 font-bold text-slate-600">Try again</button>
            </>
          ) : (
            <><Loader2 className="animate-spin" size={22} /> Page {n}</>
          )}
        </div>
      )}
    </div>
  );
}

export default function DocumentViewer({ doc, onClose }: { doc: ViewableDoc; onClose: () => void }) {
  const kind = kindOf(doc);
  const [pages, setPages] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [width, setWidth] = useState(100);
  const [goTo, setGoTo] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (kind !== "pdf") return;
    let live = true;
    countPages(doc.url)
      .then((n) => { if (live) setPages(n); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [kind, doc.url, attempt]);

  // The page behind must not scroll, and Escape closes
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const jump = useCallback((value: string) => {
    const n = Math.min(Math.max(1, Math.floor(Number(value))), pages ?? 1);
    if (Number.isFinite(n)) document.getElementById(`doc-page-${n}`)?.scrollIntoView({ block: "start" });
  }, [pages]);

  const download = () => window.open(doc.downloadUrl || doc.url, "_blank");
  const barButton = "rounded-lg bg-white/10 p-2 hover:bg-white/20 disabled:opacity-40";

  return createPortal(
    <div className="fixed inset-0 z-[300] flex flex-col bg-slate-900/95" role="dialog" aria-modal="true" aria-label={doc.title}>
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#1B3A2A] px-3 py-2.5 text-white md:px-6">
        <p className="order-1 min-w-0 flex-1 basis-0 truncate font-serif text-sm font-bold md:text-lg">{doc.title}</p>
        {/* On a phone these take their own line, so that Close stays beside the title */}
        <div className="order-3 flex w-full items-center justify-end gap-2 sm:order-2 sm:w-auto">
        {pages !== null && (
          <>
            <form onSubmit={(e) => { e.preventDefault(); jump(goTo); }} className="flex items-center gap-1.5 text-xs">
              <input value={goTo} onChange={(e) => setGoTo(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="Page" aria-label="Go to page"
                className="w-14 rounded-md border border-white/20 bg-white/10 px-2 py-1 text-center text-white placeholder:text-white/50" />
              <span className="whitespace-nowrap text-white/70">of {pages}</span>
            </form>
            <button type="button" className={barButton} onClick={() => setWidth((w) => Math.max(100, w - 50))} disabled={width <= 100} aria-label="Zoom out"><ZoomOut size={16} /></button>
            <button type="button" className={barButton} onClick={() => setWidth((w) => Math.min(250, w + 50))} disabled={width >= 250} aria-label="Zoom in"><ZoomIn size={16} /></button>
          </>
        )}
        <button type="button" className={`${barButton} flex items-center gap-1.5 text-xs font-bold`} onClick={download}>
          <Download size={16} /> <span>Download</span>
        </button>
        </div>
        <button ref={closeRef} type="button" className={`order-2 sm:order-3 ${barButton}`} onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>

      <div className="flex-1 overflow-auto p-3 md:p-6">
        {kind === "pdf" && pages !== null && (
          <div className="space-y-4">
            {Array.from({ length: pages }, (_, i) => <Page key={i} url={doc.url} n={i + 1} width={width} />)}
          </div>
        )}
        {kind === "pdf" && pages === null && !failed && (
          <div className="flex h-full items-center justify-center text-white/70"><Loader2 className="animate-spin" size={30} /></div>
        )}
        {kind === "image" && <img src={shown(doc.url)} alt={doc.title} className="mx-auto h-auto max-w-full" />}
        {kind === "video" && <video src={shown(doc.url)} controls autoPlay playsInline className="mx-auto max-h-full max-w-full" />}
        {(kind === "other" || failed) && pages === null && (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center text-sm text-white/80">
            <p className="max-w-sm">{failed ? "The document could not be opened. Check your connection." : "This type of file cannot be shown here. Download it to open it."}</p>
            <div className="flex gap-3">
              {failed && <button type="button" onClick={() => { setFailed(false); setAttempt((a) => a + 1); }} className="rounded-xl border border-white/30 px-5 py-2.5 font-bold">Try again</button>}
              <button type="button" onClick={download} className="rounded-xl bg-white px-5 py-2.5 font-bold text-[#1B3A2A]">Download</button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
