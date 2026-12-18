// A judge who has been transferred (the Help Desk emails them a link to this page) sends the documents for the
// transfer allowance here, and says whether they want professional movers. "Yes" opens the movers' form: fill it in
// on screen, or download it, fill it in and upload it. "No" ends it there.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AxiosError } from "axios";
import toast from "react-hot-toast";
import { Check, Download, FileText, Loader2, Plus, Search, Trash2, Truck, Upload, X } from "lucide-react";
import { api } from "../../api/axios";

interface Doc { id: string; kind: string; fileName: string; sizeBytes: number; createdAt: string }
interface MoveForm {
  fullName: string;
  email: string;
  phone: string;
  moveDate: string;
  currentAddress: string;
  movingTo: string;
  items: Record<string, { qty: string; comment: string }>;
  other: { name: string; qty: string; comment: string }[];
}
interface Move {
  id: string;
  wantsMovers: boolean | null;
  formMode: "system" | "upload" | null;
  formSubmittedAt: string | null;
  formFileName: string | null;
  judgeNote: string;
  docs: Doc[];
  formData: MoveForm | null;
}
interface Kind { id: string; label: string; help: string }
interface Item { id: string; label: string; hint?: string }
interface Payload {
  data: Move | null;
  kinds: Kind[];
  items: Item[];
  prefill: { fullName: string; email: string; phone: string };
}

const errorOf = (err: unknown, fallback: string) => (err instanceof AxiosError ? (err.response?.data?.message ?? fallback) : fallback);
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const size = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

const field = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#1E4620]";
const label = "block text-xs font-bold uppercase tracking-wide text-slate-500";
const card = "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm";
const primary = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E4620] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#163418] disabled:opacity-50";
const quiet = "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";

const emptyForm = (p: Payload["prefill"]): MoveForm => ({ fullName: p.fullName, email: p.email, phone: p.phone, moveDate: "", currentAddress: "", movingTo: "", items: {}, other: [] });

async function saveBlob(path: string, name: string) {
  const res = await api.get(path, { responseType: "blob" });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export default function JudgeMoving() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api.get("/my-move");
      setPayload(res.data as Payload);
    } catch (err) {
      toast.error(errorOf(err, "Could not load this page."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  // Every call answers with the updated move
  const act = async (name: string, call: () => Promise<{ data: { data: Move } }>, done?: string) => {
    setBusy(name);
    try {
      const res = await call();
      setPayload((p) => (p ? { ...p, data: { ...res.data.data, formData: res.data.data.formData ?? p.data?.formData ?? null } } : p));
      if (done) toast.success(done);
      return true;
    } catch (err) {
      toast.error(errorOf(err, "That did not work. Please try again."));
      return false;
    } finally {
      setBusy("");
    }
  };

  if (loading || !payload) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-500">
        <Loader2 className="mr-2 animate-spin" size={18} /> Loading…
      </div>
    );
  }
  const move = payload.data;

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 md:p-8">
      <div>
        <h1 className="font-serif text-2xl font-bold text-slate-900">My Transfer</h1>
        <p className="mt-1 text-sm text-slate-500">Send the documents for your transfer allowance, and tell us whether you need professional movers.</p>
      </div>

      {!move ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          There is nothing here yet. When the High Court Support Office starts your transfer, you will get an email with a link to this page.
        </p>
      ) : (
        <>
          <Documents payload={payload} move={move} busy={busy} act={act} />
          <Movers payload={payload} move={move} busy={busy} act={act} />
        </>
      )}
    </div>
  );
}

type Act = (name: string, call: () => Promise<{ data: { data: Move } }>, done?: string) => Promise<boolean>;
interface SectionProps { payload: Payload; move: Move; busy: string; act: Act }

// ─── 1. Documents ─────────────────────────────────────────────────────────────

function Documents({ payload, move, busy, act }: SectionProps) {
  const [note, setNote] = useState(move.judgeNote);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  const upload = (kind: string, list: FileList | null) => {
    if (!list?.length) return;
    const files = Array.from(list);
    if (files.some((f) => f.type !== "application/pdf")) {
      toast.error("Please attach PDF files only.");
      return;
    }
    const form = new FormData();
    form.append("kind", kind);
    files.forEach((f) => form.append("files", f));
    void act(`up-${kind}`, () => api.post("/my-move/documents", form), "Uploaded.");
    const el = inputs.current[kind];
    if (el) el.value = "";
  };

  const open = async (d: Doc) => {
    try {
      const res = await api.get(`/my-move/documents/${d.id}/download`);
      window.open(res.data.url as string, "_blank", "noopener");
    } catch (err) {
      toast.error(errorOf(err, "Could not open the document."));
    }
  };

  return (
    <section className={card}>
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="font-serif text-lg font-bold text-[#1E4620]">1. Transfer allowance documents</h2>
        <p className="mt-0.5 text-xs text-slate-500">PDF files only. You can add them now or later; the Help Desk sees them as soon as you upload.</p>
      </div>
      <div className="divide-y divide-slate-100">
        {payload.kinds.map((k) => {
          const mine = move.docs.filter((d) => d.kind === k.id);
          return (
            <div key={k.id} className="px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-800">{k.label}</p>
                  {k.help && <p className="text-xs text-slate-500">{k.help}</p>}
                </div>
                <label className={`${quiet} shrink-0 cursor-pointer !px-3 !py-2 text-xs`}>
                  {busy === `up-${k.id}` ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Upload
                  <input ref={(el) => { inputs.current[k.id] = el; }} type="file" accept="application/pdf" multiple className="hidden" disabled={Boolean(busy)} onChange={(e) => upload(k.id, e.target.files)} />
                </label>
              </div>
              {mine.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {mine.map((d) => (
                    <li key={d.id} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                      <FileText size={15} className="shrink-0 text-[#1E4620]" />
                      <button type="button" onClick={() => void open(d)} className="min-w-0 flex-1 truncate text-left font-medium text-slate-700 hover:underline">{d.fileName}</button>
                      <span className="shrink-0 text-xs text-slate-400">{size(d.sizeBytes)}</span>
                      <button type="button" aria-label={`Remove ${d.fileName}`} onClick={() => window.confirm(`Remove ${d.fileName}?`) && void act(`rm-${d.id}`, () => api.delete(`/my-move/documents/${d.id}`))} className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600">
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
        <div className="px-5 py-4">
          <label className={label} htmlFor="move-note">A note to the Help Desk (optional)</label>
          <textarea id="move-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} placeholder="For example: I am not relocating with my driver or bodyguard." className={field} />
          {note.trim() !== move.judgeNote.trim() && (
            <button type="button" disabled={Boolean(busy)} onClick={() => void act("note", () => api.put("/my-move/note", { note }), "Note saved.")} className={`${quiet} mt-2 !py-2 text-xs`}>Save note</button>
          )}
        </div>
      </div>
    </section>
  );
}

// ─── 2. Movers ────────────────────────────────────────────────────────────────

function Movers({ payload, move, busy, act }: SectionProps) {
  const [how, setHow] = useState<"" | "screen" | "upload">("");
  const [editing, setEditing] = useState(false);

  const answer = (wantsMovers: boolean) => void act("consent", () => api.post("/my-move/consent", { wantsMovers }));

  return (
    <section className={card}>
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="font-serif text-lg font-bold text-[#1E4620]">2. Movement of household items</h2>
        <p className="mt-0.5 text-xs text-slate-500">Kindly complete the form provided below to facilitate the procurement of moving services.</p>
      </div>

      <div className="space-y-4 px-5 py-5">
        <p className="text-sm font-semibold text-slate-800">Do you need professional movers?</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Do you need professional movers?">
          {[true, false].map((yes) => {
            const on = move.wantsMovers === yes;
            return (
              <button key={String(yes)} type="button" role="radio" aria-checked={on} disabled={Boolean(busy)} onClick={() => answer(yes)}
                className={`inline-flex min-w-24 items-center justify-center gap-2 rounded-xl border-2 px-5 py-2.5 text-sm font-bold ${on ? "border-[#1E4620] bg-[#1E4620] text-white" : "border-slate-200 bg-white text-slate-700 hover:border-[#1E4620]"}`}>
                {on && <Check size={15} />} {yes ? "Yes" : "No"}
              </button>
            );
          })}
        </div>

        {move.wantsMovers === false && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Noted. You do not need movers, so there is nothing more to do here. If that changes, choose Yes.</p>}

        {move.wantsMovers === true && move.formSubmittedAt && !editing && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-emerald-800"><Check size={16} /> Form received</p>
            <p className="mt-1 text-xs text-emerald-700">
              {move.formMode === "upload" ? `You uploaded ${move.formFileName ?? "your filled form"}` : "You filled it in on screen"} on {when(move.formSubmittedAt)}.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={`${quiet} !py-2 text-xs`} onClick={() => void saveBlob("/my-move/form", "movers-form.pdf").catch(() => toast.error("Could not download the form."))}><Download size={14} /> Download my copy</button>
              <button type="button" className={`${quiet} !py-2 text-xs`} onClick={() => { setEditing(true); setHow(move.formMode === "upload" ? "upload" : "screen"); }}>Send a new form instead</button>
            </div>
          </div>
        )}

        {move.wantsMovers === true && (!move.formSubmittedAt || editing) && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">How would you like to give us the form?</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setHow("screen")} className={`rounded-xl border-2 p-4 text-left ${how === "screen" ? "border-[#1E4620] bg-[#1E4620]/5" : "border-slate-200 hover:border-[#1E4620]"}`}>
                <Truck size={18} className="text-[#1E4620]" />
                <p className="mt-2 text-sm font-bold text-slate-800">Fill it in here</p>
                <p className="text-xs text-slate-500">List your items on this page.</p>
              </button>
              <button type="button" onClick={() => setHow("upload")} className={`rounded-xl border-2 p-4 text-left ${how === "upload" ? "border-[#1E4620] bg-[#1E4620]/5" : "border-slate-200 hover:border-[#1E4620]"}`}>
                <Download size={18} className="text-[#1E4620]" />
                <p className="mt-2 text-sm font-bold text-slate-800">Download, fill and upload</p>
                <p className="text-xs text-slate-500">Print the form, fill it by hand, then upload it as a PDF.</p>
              </button>
            </div>

            {how === "screen" && <ScreenForm payload={payload} move={move} busy={busy} act={act} onDone={() => setEditing(false)} />}
            {how === "upload" && <UploadForm busy={busy} act={act} onDone={() => setEditing(false)} />}
            {editing && <button type="button" className="text-xs font-semibold text-slate-500 hover:underline" onClick={() => { setEditing(false); setHow(""); }}>Cancel, keep the form I sent</button>}
          </div>
        )}
      </div>
    </section>
  );
}

function UploadForm({ busy, act, onDone }: { busy: string; act: Act; onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);

  const send = async () => {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    if (await act("form-file", () => api.post("/my-move/form-file", form), "Form received.")) onDone();
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <button type="button" className={`${quiet} !py-2 text-xs`} onClick={() => void saveBlob("/my-move/blank-form", "movers-form.pdf").catch(() => toast.error("Could not download the form."))}>
        <Download size={14} /> 1. Download the blank form
      </button>
      <div>
        <p className="text-xs font-semibold text-slate-600">2. Upload the filled form (PDF)</p>
        <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-600 hover:border-[#1E4620]">
          <Upload size={16} />
          <span className="min-w-0 flex-1 truncate">{file ? file.name : "Choose the filled form"}</span>
          <input ref={input} type="file" accept="application/pdf" className="hidden" onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            if (f && f.type !== "application/pdf") {
              toast.error("Please attach the filled form as a PDF file.");
              e.target.value = "";
              setFile(null);
              return;
            }
            setFile(f);
          }} />
        </label>
      </div>
      <button type="button" disabled={!file || Boolean(busy)} onClick={() => void send()} className={primary}>
        {busy === "form-file" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Send the form
      </button>
    </div>
  );
}

function ScreenForm({ payload, move, busy, act, onDone }: SectionProps & { onDone: () => void }) {
  const [form, setForm] = useState<MoveForm>(() => move.formData ?? emptyForm(payload.prefill));
  const [find, setFind] = useState("");
  const set = (patch: Partial<MoveForm>) => setForm((f) => ({ ...f, ...patch }));
  const setItem = (id: string, patch: Partial<{ qty: string; comment: string }>) =>
    setForm((f) => ({ ...f, items: { ...f.items, [id]: { ...(f.items[id] ?? { qty: "", comment: "" }), ...patch } } }));
  const shown = useMemo(() => payload.items.filter((i) => !find.trim() || i.label.toLowerCase().includes(find.trim().toLowerCase())), [payload.items, find]);
  const chosen = Object.values(form.items).filter((v) => v.qty.trim() || v.comment.trim()).length + form.other.filter((o) => o.name.trim()).length;

  const save = async (submit: boolean) => {
    const ok = await act(submit ? "form-send" : "form-draft", () => api.put("/my-move/form", { data: form, submit }), submit ? "Form received." : "Draft saved.");
    if (ok && submit) onDone();
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className={label}>Full name</label><input className={field} value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} /></div>
        <div><label className={label}>Email address</label><input className={field} type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} /></div>
        <div><label className={label}>Cell phone number</label><input className={field} inputMode="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} /></div>
        <div><label className={label}>Planned move date</label><input className={field} type="date" value={form.moveDate} onChange={(e) => set({ moveDate: e.target.value })} /></div>
        <div className="sm:col-span-2"><label className={label}>Current house address</label><input className={field} value={form.currentAddress} onChange={(e) => set({ currentAddress: e.target.value })} /></div>
        <div className="sm:col-span-2"><label className={label}>Moving to</label><input className={field} value={form.movingTo} onChange={(e) => set({ movingTo: e.target.value })} /></div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-slate-800">Items to be moved <span className="font-normal text-slate-500">({chosen} listed)</span></p>
          <div className="relative w-44">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find an item" className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-2 text-xs outline-none focus:border-[#1E4620]" />
          </div>
        </div>
        <p className="mt-1 text-xs text-slate-500">Fill in the quantity (and a comment if needed) only for the items you are moving.</p>
        <ul className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {shown.map((i) => {
            const v = form.items[i.id];
            return (
              <li key={i.id} className={`grid grid-cols-[minmax(0,1fr)_4.5rem] gap-2 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_5rem_minmax(0,1fr)] ${v?.qty?.trim() ? "bg-[#1E4620]/5" : ""}`}>
                <div className="min-w-0 self-center">
                  <p className="text-sm font-semibold text-slate-800">{i.label}</p>
                  {i.hint && <p className="text-[11px] text-slate-500">{i.hint}</p>}
                </div>
                <input aria-label={`${i.label} quantity`} placeholder="Qty" value={v?.qty ?? ""} onChange={(e) => setItem(i.id, { qty: e.target.value })} className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-[#1E4620]" />
                <input aria-label={`${i.label} comments`} placeholder="Comments" value={v?.comment ?? ""} onChange={(e) => setItem(i.id, { comment: e.target.value })} className="col-span-2 rounded-lg border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-[#1E4620] sm:col-span-1" />
              </li>
            );
          })}
          {shown.length === 0 && <li className="px-3 py-4 text-center text-sm text-slate-500">No item matches. Add it under "Any other items" below.</li>}
        </ul>
      </div>

      <div>
        <p className="text-sm font-bold text-slate-800">Any other items</p>
        <div className="mt-2 space-y-2">
          {form.other.map((o, n) => (
            <div key={n} className="grid grid-cols-[minmax(0,1fr)_4.5rem_2rem] gap-2 sm:grid-cols-[minmax(0,1fr)_5rem_minmax(0,1fr)_2rem]">
              <input aria-label="Other item" placeholder="Item" value={o.name} onChange={(e) => set({ other: form.other.map((x, k) => (k === n ? { ...x, name: e.target.value } : x)) })} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-[#1E4620]" />
              <input aria-label="Other item quantity" placeholder="Qty" value={o.qty} onChange={(e) => set({ other: form.other.map((x, k) => (k === n ? { ...x, qty: e.target.value } : x)) })} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-[#1E4620]" />
              <input aria-label="Other item comments" placeholder="Comments" value={o.comment} onChange={(e) => set({ other: form.other.map((x, k) => (k === n ? { ...x, comment: e.target.value } : x)) })} className="col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-[#1E4620] sm:col-span-1" />
              <button type="button" aria-label="Remove this item" onClick={() => set({ other: form.other.filter((_, k) => k !== n) })} className="rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"><X size={15} className="mx-auto" /></button>
            </div>
          ))}
          <button type="button" onClick={() => set({ other: [...form.other, { name: "", qty: "", comment: "" }] })} className={`${quiet} !py-2 text-xs`}><Plus size={14} /> Add another item</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={Boolean(busy)} onClick={() => void save(true)} className={primary}>
          {busy === "form-send" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Send the form
        </button>
        <button type="button" disabled={Boolean(busy)} onClick={() => void save(false)} className={quiet}>
          {busy === "form-draft" && <Loader2 size={15} className="animate-spin" />} Save and finish later
        </button>
      </div>
    </div>
  );
}
