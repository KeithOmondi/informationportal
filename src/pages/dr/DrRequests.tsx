// src/pages/dr/DrRequests.tsx
//
// The DR asks for folders and registers (they go to the store) or furniture (it goes to Court Admin, then the
// Registrar). The DR only picks from the items the system already has and types the quantity, so every request uses
// the same names. Each request shows where it is and what happened to it, and the DR confirms receipt here.

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { CheckCircle2, ChevronRight, Inbox, Loader2, PackagePlus, Search, Send, X } from "lucide-react";
import { api } from "../../api/axios";
import DrPageHeader from "../../components/dr/DrPageHeader";

type Kind = "supplies" | "furniture";
type Tone = "waiting" | "progress" | "done" | "stopped";
interface Stage { label: string; where: string; tone: Tone }
interface Setup { name: string; station: { id: string; name: string } | null; open: boolean; paused?: boolean; opens_on_text: string }
interface Item { id: string; name: string; unit: string | null; station_group: string; category: string }
interface Summary {
  id: string; ref_no: string; kind: Kind; created_at: string; line_count: number; total_qty: number; stage: Stage;
  return_reason: string | null; decision_note: string | null;
}
interface Detail extends Summary {
  lines: { id: string; item_name: string; unit: string | null; station_group: string; quantity: number }[];
  timeline: { at: string; by_name: string; what: string }[];
  can_withdraw: boolean;
  can_confirm_receipt: boolean;
  ems_no: string | null;
}

const errMsg = (e: unknown, fb: string) => (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fb;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
const when = (iso: string) => new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const KIND_LABEL: Record<Kind, string> = { supplies: "Folders & Registers", furniture: "Furniture" };
const KIND_ROUTE: Record<Kind, string> = { supplies: "Goes to ORHC", furniture: "Goes to Court Admin, then the Registrar for approval" };
const GROUP: Record<string, string> = { FILE_FOLDERS: "File folders", REGISTERS: "Registers", FURNITURE: "Furniture" };
// Folders and registers are separate tabs in one request; furniture is a single list
const ORDER = ["FILE_FOLDERS", "REGISTERS", "FURNITURE"];
const TABS_FOR: Record<Kind, string[]> = { supplies: ["FILE_FOLDERS", "REGISTERS"], furniture: ["FURNITURE"] };
const ONE: Record<string, [string, string]> = { FILE_FOLDERS: ["file folder", "file folders"], REGISTERS: ["register", "registers"] };
const FIND: Record<string, string> = { FILE_FOLDERS: "a file folder", REGISTERS: "a register", FURNITURE: "furniture" };
/** "Civil: Civil Cases" under the Civil heading reads as "Civil Cases" */
const shortName = (i: Item) => {
  const p = `${i.category}: `;
  return i.name.toLowerCase().startsWith(p.toLowerCase()) && i.name.length > p.length ? i.name.slice(p.length) : i.name;
};
const TONE: Record<Tone, string> = {
  waiting: "bg-amber-50 text-amber-800 ring-amber-200",
  progress: "bg-sky-50 text-sky-800 ring-sky-200",
  done: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  stopped: "bg-slate-100 text-slate-600 ring-slate-200",
};
const Pill = ({ s }: { s: Stage }) => (
  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${TONE[s.tone]}`}>{s.label}</span>
);

export default function DrRequests() {
  const [params, setParams] = useSearchParams();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [rows, setRows] = useState<Summary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newKind, setNewKind] = useState<Kind | null>(null);
  const [reloads, setReloads] = useState(0);
  const openId = params.get("open");

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [s, r] = await Promise.all([api.get("/dr-requests/setup"), api.get("/dr-requests")]);
        if (live) { setSetup(s.data.data as Setup); setRows(r.data.data as Summary[]); setError(null); }
      } catch (e) {
        if (live) { setError(errMsg(e, "Could not load your requests")); setRows([]); }
      }
    })();
    return () => { live = false; };
  }, [reloads]);

  const open = (id: string) => { params.set("open", id); setParams(params, { replace: true }); };
  const close = () => { params.delete("open"); setParams(params, { replace: true }); };
  const canSend = !!setup?.open && !!setup?.station;

  return (
    <div className="space-y-6">
      <DrPageHeader
        eyebrow={setup?.station?.name ?? "My desk"}
        title="Requests"
        description={`Ask for file folders, registers or furniture for ${setup?.station?.name ?? "your station"}. Pick the items and enter how many you need.`}
      />

      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      {setup && !setup.station && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Your station is not set in the DR list yet, so requests cannot be sent. Please ask the Office of the Registrar High Court to set it.
        </p>
      )}
      {setup && setup.station && !setup.open && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {setup.paused
            ? "Requests from this portal are paused for now. Please send requests as you do now."
            : `Requests from this portal open on ${setup.opens_on_text}. Until then, please send requests as you do now.`}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {(["supplies", "furniture"] as Kind[]).map((k) => (
          <button key={k} type="button" disabled={!canSend} onClick={() => setNewKind(k)}
            className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#355E3B]/40 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-sm">
            <div className="rounded-lg bg-[#355E3B] p-2.5 text-[#E5CF9A]"><PackagePlus size={20} /></div>
            <div className="min-w-0">
              <div className="font-semibold text-[#1a3a32]">New request: {KIND_LABEL[k]}</div>
              <div className="text-xs text-slate-500">{KIND_ROUTE[k]}</div>
            </div>
          </button>
        ))}
      </div>

      <div>
        <h2 className="mb-3 font-serif text-lg font-bold text-[#1a3a32]">My requests</h2>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {rows === null ? (
            <div className="flex items-center justify-center gap-2 p-10 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-10 text-slate-500"><Inbox size={22} /> No requests yet.</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {rows.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => open(r.id)} className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#355E3B]">{r.ref_no}</span>
                        <span className="text-xs text-slate-500">{KIND_LABEL[r.kind]} · {r.line_count} item{r.line_count === 1 ? "" : "s"} · {day(r.created_at)}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2"><Pill s={r.stage} /><span className="text-xs text-slate-500">{r.stage.where}</span></div>
                    </div>
                    <ChevronRight size={18} className="text-slate-400" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {newKind && setup?.station && (
        <NewRequest kind={newKind} onClose={() => setNewKind(null)}
          onSent={(id) => { setNewKind(null); setReloads((n) => n + 1); open(id); }} />
      )}
      {openId && <RequestDetail key={openId} id={openId} onClose={close} onChanged={() => setReloads((n) => n + 1)} />}
    </div>
  );
}

function Modal({ title, sub, onClose, children }: { title: string; sub?: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[140] flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <div className="font-serif text-lg font-black text-[#355E3B]">{title}</div>
            {sub && <div className="text-sm text-slate-500">{sub}</div>}
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Close"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function NewRequest({ kind, onClose, onSent }: { kind: Kind; onClose: () => void; onSent: (id: string) => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  // Read again on opening: the station may have changed since the page was loaded
  const [station, setStation] = useState<{ id: string; name: string } | null>(null);
  const [qty, setQty] = useState<Record<string, string>>({});
  const tabs = TABS_FOR[kind];
  const [tab, setTab] = useState(tabs[0]);
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([api.get("/dr-requests/items", { params: { kind } }), api.get("/dr-requests/setup")])
      .then(([res, setup]) => { if (live) { setItems(res.data.data as Item[]); setStation((setup.data.data as Setup).station); } })
      .catch((e) => { if (live) { toast.error(errMsg(e, "Could not load the items")); setItems([]); } });
    return () => { live = false; };
  }, [kind]);

  const picked = useMemo(
    () => Object.entries(qty).filter(([, v]) => v.trim() !== "").map(([item_id, v]) => ({ item_id, quantity: Number(v) })),
    [qty],
  );
  const bad = picked.some((p) => !Number.isInteger(p.quantity) || p.quantity < 1);
  const all = items ?? [];
  const term = q.trim().toLowerCase();
  const hits = (i: Item) => !term || `${i.name} ${i.category}`.toLowerCase().includes(term);
  const inTab = all.filter((i) => i.station_group === tab);
  const cats = [...new Set(inTab.map((i) => i.category))];
  const shown = inTab.filter((i) => (!cat || i.category === cat) && hits(i));
  const groups = [...new Set(shown.map((i) => i.category))];
  const pickedIn = (g: string, c?: string) =>
    all.filter((i) => i.station_group === g && (!c || i.category === c) && (qty[i.id] ?? "").trim() !== "").length;
  // A search with nothing here but matches on the other tab offers to go there
  const elsewhere = term ? tabs.filter((t) => t !== tab).map((t) => ({ t, n: all.filter((i) => i.station_group === t && hits(i)).length })).filter((x) => x.n > 0) : [];
  const goTab = (t: string) => { setTab(t); setCat(""); };

  const send = async () => {
    setBusy(true);
    try {
      const res = await api.post("/dr-requests", { kind, lines: picked, station_id: station?.id });
      toast.success(`Request ${res.data.data.ref_no} sent`);
      onSent(res.data.data.id as string);
    } catch (e) {
      toast.error(errMsg(e, "The request could not be sent"));
    } finally {
      setBusy(false);
    }
  };

  const chip = (on: boolean) =>
    `inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 transition-colors ${
      on ? "bg-[#355E3B] text-white ring-[#355E3B]" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`;

  return (
    <Modal title={`New request: ${KIND_LABEL[kind]}`} sub={`${station?.name ?? "Checking your station…"} · ${KIND_ROUTE[kind]}`} onClose={onClose}>
      <div className="space-y-3 border-b border-slate-100 px-5 py-3">
        {tabs.length > 1 && (
          <div role="tablist" aria-label="What to request" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {tabs.map((t) => {
              const n = pickedIn(t);
              return (
                <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => goTab(t)}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    tab === t ? "bg-white text-[#355E3B] shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
                  {GROUP[t] ?? t}
                  <span className="text-xs font-normal text-slate-400">{all.filter((i) => i.station_group === t).length}</span>
                  {n > 0 && <span className="rounded-full bg-emerald-600 px-1.5 text-[11px] font-bold text-white">{n} picked</span>}
                </button>
              );
            })}
          </div>
        )}
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find ${FIND[tab] ?? "an item"}`} aria-label="Find an item"
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-9 text-sm focus:border-[#355E3B] focus:outline-none" />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X size={14} /></button>
          )}
        </div>
        {cats.length > 1 && (
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <button type="button" onClick={() => setCat("")} className={chip(!cat)}>All</button>
            {cats.map((c) => {
              const n = pickedIn(tab, c);
              return (
                <button key={c} type="button" onClick={() => setCat(cat === c ? "" : c)} className={chip(cat === c)}>
                  {c}{n > 0 && <span className={`rounded-full px-1.5 text-[10px] font-bold ${cat === c ? "bg-white/25" : "bg-emerald-100 text-emerald-800"}`}>{n}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="min-h-[40vh] flex-1 overflow-y-auto px-5 py-3">
        {items === null ? (
          <div className="flex items-center gap-2 p-6 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading items…</div>
        ) : shown.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            {inTab.length === 0 ? `No ${(GROUP[tab] ?? "items").toLowerCase()} are on the list yet.` : "No item matches."}
            {cat && term && <div className="mt-1">Searching in {cat} only. <button type="button" onClick={() => setCat("")} className="font-semibold text-[#355E3B] underline">Search all</button></div>}
            {elsewhere.map((x) => (
              <div key={x.t} className="mt-2">
                <button type="button" onClick={() => goTab(x.t)} className="font-semibold text-[#355E3B] underline">
                  {x.n} match{x.n === 1 ? "" : "es"} in {GROUP[x.t] ?? x.t}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <>
            {groups.map((g) => (
              <div key={g} className="mb-4">
                <div className="mb-1 text-[10px] font-black uppercase tracking-[0.15em] text-[#C5A059]">{g}</div>
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {shown.filter((i) => i.category === g).map((i) => {
                    const v = qty[i.id] ?? "";
                    return (
                      <li key={i.id} className={`flex items-center gap-3 px-3 py-2 ${v ? "bg-emerald-50/50" : ""}`}>
                        <div className="min-w-0 flex-1 text-sm text-slate-800">{shortName(i)}{i.unit && <span className="ml-1 text-xs text-slate-400">({i.unit})</span>}</div>
                        <input type="number" inputMode="numeric" min={1} placeholder="Qty" value={v} aria-label={`Quantity of ${i.name}`}
                          onChange={(e) => setQty((x) => ({ ...x, [i.id]: e.target.value }))}
                          className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-right text-sm focus:border-[#355E3B] focus:outline-none" />
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {elsewhere.map((x) => (
              <button key={x.t} type="button" onClick={() => goTab(x.t)} className="mb-2 text-sm font-semibold text-[#355E3B] underline">
                Also {x.n} match{x.n === 1 ? "" : "es"} in {GROUP[x.t] ?? x.t}
              </button>
            ))}
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3">
        <div className="text-sm text-slate-600">
          {picked.length === 0
            ? "Enter a quantity next to each item you need."
            : `${picked.length} item${picked.length === 1 ? "" : "s"} picked${tabs.length > 1 ? ` (${tabs.map((t) => { const n = pickedIn(t); return `${n} ${(ONE[t] ?? [t, t])[n === 1 ? 0 : 1]}`; }).join(", ")})` : ""}`}
          {bad && <div className="text-xs text-rose-700">Quantities must be whole numbers, 1 or more.</div>}
        </div>
        <button type="button" disabled={busy || !station || picked.length === 0 || bad} onClick={() => void send()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#355E3B] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send size={16} />} Send request
        </button>
      </div>
    </Modal>
  );
}

function RequestDetail({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const [note, setNote] = useState("");
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    let live = true;
    api.get(`/dr-requests/${id}`)
      .then((res) => live && setD(res.data.data as Detail))
      .catch((e) => live && setErr(errMsg(e, "Could not open this request")));
    return () => { live = false; };
  }, [id, reloads]);

  const post = async (path: string, body: object, done: string) => {
    setBusy(true);
    try {
      await api.post(`/dr-requests/${id}/${path}`, body);
      toast.success(done);
      setMissing(false); setNote("");
      setReloads((n) => n + 1);
      onChanged();
    } catch (e) {
      toast.error(errMsg(e, "That did not work"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={d?.ref_no ?? "Request"} sub={d ? `${KIND_LABEL[d.kind]} · sent ${day(d.created_at)}` : undefined} onClose={onClose}>
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {err && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{err}</p>}
        {!d && !err && <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>}
        {d && (
          <>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="flex flex-wrap items-center gap-2"><Pill s={d.stage} /></div>
              <div className="mt-1 text-sm text-slate-600">Where it is: <span className="font-semibold text-slate-800">{d.stage.where}</span></div>
              {d.ems_no && <div className="mt-1 text-sm text-slate-600">EMS No: <span className="font-mono font-semibold text-slate-800">{d.ems_no}</span></div>}
              {d.return_reason && <div className="mt-1 text-sm text-slate-700">Reason: {d.return_reason}</div>}
              {d.decision_note && <div className="mt-1 text-sm text-slate-700">Registrar: {d.decision_note}</div>}
            </div>

            {/* Grouped by type, so a folder and a register with the same name are told apart */}
            {[...new Set(d.lines.map((l) => l.station_group))]
              .sort((x, y) => (ORDER.indexOf(x) + 99) % 99 - (ORDER.indexOf(y) + 99) % 99)
              .map((g) => {
                const ls = d.lines.filter((l) => l.station_group === g);
                return (
                  <div key={g}>
                    <div className="mb-1 text-[10px] font-black uppercase tracking-[0.15em] text-[#C5A059]">
                      {GROUP[g] ?? g} · {ls.length} item{ls.length === 1 ? "" : "s"}
                    </div>
                    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {ls.map((l) => (
                        <li key={l.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                          <span className="text-slate-800">{l.item_name}</span>
                          <span className="font-semibold text-slate-800">{l.quantity.toLocaleString()}{l.unit && <span className="ml-1 font-normal text-slate-400">{l.unit}</span>}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}

            {d.can_confirm_receipt && (
              <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="text-sm font-semibold text-slate-800">Have the items arrived?</div>
                {missing ? (
                  <>
                    <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is missing or damaged?"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#355E3B] focus:outline-none" />
                    <div className="flex gap-2">
                      <button type="button" disabled={busy || note.trim().length < 3} onClick={() => void post("receipt", { outcome: "missing", note }, "Sent to ORHC")}
                        className="rounded-xl bg-rose-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Report it</button>
                      <button type="button" onClick={() => setMissing(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Back</button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={() => void post("receipt", { outcome: "all" }, "Thank you. Receipt confirmed.")}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#355E3B] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
                      <CheckCircle2 size={16} /> Everything arrived
                    </button>
                    <button type="button" onClick={() => setMissing(true)} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700">Something is missing</button>
                  </div>
                )}
              </div>
            )}

            <div>
              <h3 className="mb-2 text-[10px] font-black uppercase tracking-[0.15em] text-slate-500">What has happened</h3>
              <ol className="space-y-2 border-l-2 border-[#C5A059]/40 pl-4">
                {d.timeline.map((e, i) => (
                  <li key={i} className="text-sm">
                    <div className="text-slate-800">{e.what}</div>
                    <div className="text-xs text-slate-500">{e.by_name} · {when(e.at)}</div>
                  </li>
                ))}
              </ol>
            </div>

            {d.can_withdraw && (
              <button type="button" disabled={busy}
                onClick={() => { if (window.confirm("Withdraw this request?")) void post("withdraw", {}, "Request withdrawn"); }}
                className="text-sm font-semibold text-rose-700 hover:underline disabled:opacity-50">
                Withdraw this request
              </button>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
