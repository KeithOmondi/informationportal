// A judge adds their utility bills here instead of emailing them to the Registry, and follows each one
// until it is paid. A bill can be corrected or withdrawn only until the Registry starts on it.
import { useCallback, useEffect, useRef, useState } from "react";
import { AxiosError } from "axios";
import toast from "react-hot-toast";
import { Check, Droplets, FileText, Loader2, Paperclip, Pencil, Send, Trash2, Wifi, X, Zap } from "lucide-react";
import { api } from "../../api/axios";
import BillMonthPicker from "../../components/BillMonthPicker";
import { billMonthLabel, parseBillMonth } from "../../lib/billMonth";

interface Bill {
  id: string;
  utilityType: string;
  amount: number;
  billMonth: string;
  dateReceived: string | null;
  stage: "Sent" | "Received" | "With approval" | "Approved" | "Paid" | "Returned";
  acknowledgedAt: string | null;
  billUrl: string | null;
  sentByYou: boolean;
  /** The staff member who entered the bill, when the judge did not. */
  addedBy?: string | null;
  editable: boolean;
}

interface Listing {
  registered: boolean;
  message?: string;
  name?: string;
  pj?: string;
  types: string[];
  data: Bill[];
}

const STAGE_STYLE: Record<Bill["stage"], string> = {
  Sent: "bg-slate-100 text-slate-600",
  Received: "bg-teal-50 text-teal-700",
  "With approval": "bg-amber-50 text-amber-700",
  Approved: "bg-blue-50 text-blue-700",
  Paid: "bg-emerald-50 text-emerald-700",
  Returned: "bg-red-50 text-red-700",
};

const TYPE_ICON: Record<string, typeof Zap> = { Electricity: Zap, Water: Droplets, Internet: Wifi };

/** The road of a bill, as the judge follows it. "Returned" is off this road. */
const STEPS: Bill["stage"][] = ["Sent", "Received", "With approval", "Approved", "Paid"];

function Progress({ stage }: { stage: Bill["stage"] }) {
  const at = STEPS.indexOf(stage);
  if (at < 0) return null;
  return (
    <ol className="mt-3 flex" aria-label={`Progress: ${stage}`}>
      {STEPS.map((step, i) => (
        <li key={step} className="relative flex-1 text-center">
          {i > 0 && <span className={`absolute right-1/2 top-[7px] h-0.5 w-full ${i <= at ? "bg-[#1E4620]" : "bg-slate-200"}`} />}
          <span className={`relative mx-auto flex h-4 w-4 items-center justify-center rounded-full border-2 ${i <= at ? "border-[#1E4620] bg-[#1E4620] text-white" : "border-slate-300 bg-white"}`}>
            {i <= at && <Check size={9} strokeWidth={4} />}
          </span>
          <span className={`mt-1 block text-[10px] leading-tight ${i === at ? "font-bold text-[#1E4620]" : "text-slate-400"}`}>{step}</span>
        </li>
      ))}
    </ol>
  );
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const money = (n: number) => `KES ${n.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const errorOf = (err: unknown, fallback: string) =>
  err instanceof AxiosError ? (err.response?.data?.message ?? fallback) : fallback;

const input =
  "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-[#1E4620]";
const label = "block text-xs font-semibold text-slate-600";

export default function JudgeUtilities() {
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Bill | null>(null);
  const [type, setType] = useState("Electricity");
  const [amount, setAmount] = useState("");
  const [month, setMonth] = useState(billMonthLabel(thisMonth()));
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<Listing>("/utilities");
      setListing(data);
    } catch (err) {
      toast.error(errorOf(err, "Could not load your bills."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const reset = () => {
    setEditing(null);
    setAmount("");
    setFile(null);
    setMonth(billMonthLabel(thisMonth()));
    if (fileRef.current) fileRef.current.value = "";
  };

  const startEdit = (b: Bill) => {
    setEditing(b);
    setType(b.utilityType);
    setAmount(String(b.amount));
    // a bill the Registry recorded with no readable month has to be given one
    setMonth(parseBillMonth(b.billMonth) ? b.billMonth : "");
    setFile(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parseBillMonth(month)) {
      toast.error("Choose the month, or months, the bill is for.");
      return;
    }
    const form = new FormData();
    form.append("amount", amount);
    form.append("bill_month", month);
    if (file) form.append("bill", file);
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/utilities/${editing.id}`, form);
        toast.success("Bill updated.");
      } else {
        form.append("utility_type", type);
        await api.post("/utilities", form);
        toast.success("Bill sent to the Judges Support Desk.");
      }
      reset();
      await load();
    } catch (err) {
      toast.error(errorOf(err, "Could not save your bill."));
    } finally {
      setSaving(false);
    }
  };

  const withdraw = async (b: Bill) => {
    if (!window.confirm(`Withdraw the ${b.utilityType} bill for ${b.billMonth} (${money(b.amount)})?`)) return;
    try {
      await api.delete(`/utilities/${b.id}`);
      toast.success("Bill withdrawn.");
      if (editing?.id === b.id) reset();
      await load();
    } catch (err) {
      toast.error(errorOf(err, "Could not withdraw the bill."));
      await load();
    }
  };

  if (loading || !listing) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-500">
        <Loader2 className="mr-2 animate-spin" size={18} /> Loading…
      </div>
    );
  }

  const waiting = listing.data.filter((b) => b.stage !== "Paid" && b.stage !== "Returned");
  const waitingTotal = waiting.reduce((sum, b) => sum + b.amount, 0);

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-8">
      <div>
        <h1 className="font-serif text-2xl font-bold text-slate-900">My Utilities</h1>
        <p className="mt-1 text-sm text-slate-500">
          Send your bills to the Judges Support Desk and follow each one until it is paid.
          {listing.name ? ` ${listing.name}${listing.pj ? ` · PJ ${listing.pj}` : ""}` : ""}
        </p>
      </div>

      {!listing.registered ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">{listing.message}</p>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <form onSubmit={submit} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="font-serif text-lg font-bold text-[#1E4620]">
                {editing ? `Correct your ${editing.utilityType} bill` : "Add a bill"}
              </h2>
              {editing && (
                <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800">
                  <X size={14} /> Cancel
                </button>
              )}
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Type of bill">
                {listing.types.map((t) => {
                  const Icon = TYPE_ICON[t] ?? FileText;
                  // Internet bills are not taken for now: shown, but cannot be chosen
                  const off = t === "Internet";
                  const on = type === t && !off;
                  return (
                    <button key={t} type="button" role="radio" aria-checked={on} disabled={!!editing || off} onClick={() => setType(t)}
                      title={off ? "Not available at the moment" : undefined}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border py-3 text-xs font-semibold disabled:cursor-not-allowed ${
                        off ? "border-slate-200 bg-slate-100 text-slate-400 opacity-60"
                          : on ? "border-[#1E4620] bg-[#1E4620] text-white" : "border-slate-200 text-slate-500 hover:border-[#1E4620] disabled:opacity-40"
                      }`}>
                      <Icon size={18} /> {t}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-4">
                <label className={label}>
                  Amount (KES)
                  <input className={input} inputMode="decimal" placeholder="e.g. 4,250.00" value={amount} onChange={(e) => setAmount(e.target.value)} required />
                </label>
                <div className={label}>
                  Bill is for (month)
                  <BillMonthPicker value={month} onChange={setMonth} max={thisMonth()} />
                </div>
              </div>

              <div>
                <span className={label}>
                  Copy of the bill {editing ? "(leave empty to keep the current one)" : "(PDF only, recommended)"}
                </span>
                <label className={`mt-1 flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-5 text-center text-sm hover:border-[#1E4620] ${file ? "border-[#1E4620] bg-[#1E4620]/5 text-[#1E4620]" : "border-slate-200 bg-slate-50 text-slate-500"}`}>
                  <Paperclip size={18} />
                  <span className="max-w-full break-all">{file ? file.name : "Tap to attach the bill"}</span>
                  <input ref={fileRef} type="file" accept="application/pdf" className="hidden"
                    onChange={(e) => {
                      const picked = e.target.files?.[0] ?? null;
                      if (picked && picked.type !== "application/pdf") {
                        toast.error("Please attach the bill as a PDF file.");
                        e.target.value = "";
                        setFile(null);
                        return;
                      }
                      setFile(picked);
                    }} />
                </label>
              </div>

              <button type="submit" disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E4620] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
                {saving ? <Loader2 size={16} className="animate-spin" /> : editing ? <Pencil size={16} /> : <Send size={16} />}
                {editing ? "Save changes" : "Submit to Judges Support Desk"}
              </button>
            </div>
          </form>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <h2 className="font-serif text-lg font-bold text-[#1E4620]">Your bills</h2>
              {waiting.length > 0 && (
                <p className="text-xs text-slate-500">
                  {waiting.length} not yet paid · <span className="font-bold text-slate-800">{money(waitingTotal)}</span>
                </p>
              )}
            </div>
            {listing.data.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-slate-400">No bills yet. Add your first one with the form.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {listing.data.map((b) => {
                  const Icon = TYPE_ICON[b.utilityType] ?? FileText;
                  return (
                    <li key={b.id} className={`px-5 py-4 ${editing?.id === b.id ? "bg-amber-50/60" : ""}`}>
                      <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1E4620]/10 text-[#1E4620]"><Icon size={18} /></span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900">{b.utilityType} · {b.billMonth}</p>
                          <p className="text-xs text-slate-400">
                            {b.acknowledgedAt ? `Received by the Registry ${day(b.acknowledgedAt)}` : b.dateReceived ? `Sent ${day(b.dateReceived)}` : ""}
                            {b.sentByYou ? "" : ` · added by ${b.addedBy ?? "the Registry"}`}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-slate-900">{money(b.amount)}</p>
                          {b.stage === "Returned" && <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STAGE_STYLE.Returned}`}>Returned</span>}
                        </div>
                      </div>
                      <Progress stage={b.stage} />
                      {(b.billUrl || b.editable) && (
                        <div className="mt-2 flex justify-end gap-1 text-xs font-semibold text-slate-500">
                          {b.billUrl && (
                            <a href={b.billUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 hover:text-[#1E4620]">
                              <FileText size={14} /> View bill
                            </a>
                          )}
                          {b.editable && (
                            <>
                              <button type="button" onClick={() => startEdit(b)} className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 hover:text-[#1E4620]">
                                <Pencil size={14} /> Correct
                              </button>
                              <button type="button" onClick={() => void withdraw(b)} className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-red-50 hover:text-red-600">
                                <Trash2 size={14} /> Withdraw
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
