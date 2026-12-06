// Chooses the month, or months, a utility bill is for: one month, a run of months (From - To), or months picked
// one by one (January, March and December, say). Nothing later than `max` ("YYYY-MM") can be chosen.

import { useState } from "react";
import { billMonthLabel, billMonthsLabel, MAX_TEXT, monthsCovered, parseBillMonth } from "../lib/billMonth";

const box = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-[#1E4620]";
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Mode = "one" | "range" | "pick";
const MODES: [Mode, string][] = [["one", "One month"], ["range", "From – To"], ["pick", "Pick months"]];

interface Props {
  /** The text kept for the bill ("Oct 2026", "May 2026 - Sep 2026", "Jan, Mar, Dec 2026"), or "" */
  value: string;
  onChange: (text: string) => void;
  max: string;
}

export default function BillMonthPicker({ value, onChange, max }: Props) {
  const month = parseBillMonth(value);
  const inferred: Mode = month?.months ? "pick" : month && month.to !== month.from ? "range" : "one";
  const [chosen, setChosen] = useState<Mode | null>(null);
  const mode = chosen ?? inferred;
  const [year, setYear] = useState(() => Number((month?.from ?? max).slice(0, 4)));
  const [full, setFull] = useState(false);

  const picked = month?.months ?? (month ? [month.from] : []);
  const saveRange = (from: string, to: string) => onChange(from ? billMonthLabel(from, to) : "");
  const savePicked = (months: string[]) => {
    const sorted = [...new Set(months)].sort();
    onChange(sorted.length ? billMonthsLabel(sorted) : "");
  };

  const switchTo = (next: Mode) => {
    if (next === mode) return;
    setChosen(next);
    setFull(false);
    if (!month) return;
    // keep what is already chosen, in the new form
    if (next === "one") saveRange(month.from, "");
    else if (next === "range") saveRange(month.from, month.to);
    else {
      const months = monthsCovered(month);
      savePicked(billMonthsLabel(months).length <= MAX_TEXT ? months : [month.from]);
    }
  };

  const toggle = (m: string) => {
    const next = picked.includes(m) ? picked.filter((x) => x !== m) : [...picked, m];
    if (next.length && billMonthsLabel(next).length > MAX_TEXT) {
      setFull(true);
      return;
    }
    setFull(false);
    savePicked(next);
  };

  const from = month?.months ? "" : month?.from ?? "";

  return (
    <div>
      <div role="tablist" aria-label="How the bill's months are chosen" className="mt-1 flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
        {MODES.map(([id, text]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            onClick={() => switchTo(id)}
            className={`flex-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-semibold ${mode === id ? "bg-[#1E4620] text-white" : "text-slate-600 hover:bg-slate-100"}`}
          >
            {text}
          </button>
        ))}
      </div>

      {mode === "one" && (
        <input className={box} type="month" aria-label="Bill month" max={max} value={from} onChange={(e) => saveRange(e.target.value, "")} />
      )}

      {mode === "range" && (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] font-semibold text-slate-500">
            From
            <input
              className={box}
              type="month"
              max={max}
              value={from}
              onChange={(e) => saveRange(e.target.value, month && month.to > e.target.value ? month.to : "")}
            />
          </label>
          <label className="text-[11px] font-semibold text-slate-500">
            To
            <input
              className={box}
              type="month"
              min={month?.from}
              max={max}
              disabled={!month || Boolean(month.months)}
              value={month && !month.months && month.to !== month.from ? month.to : ""}
              onChange={(e) => { if (month) saveRange(month.from, e.target.value); }}
            />
          </label>
        </div>
      )}

      {mode === "pick" && (
        <div className="mt-1 rounded-lg border border-slate-200 bg-white p-2.5">
          <div className="mb-2 flex items-center justify-between text-sm">
            <button type="button" aria-label="Earlier year" onClick={() => setYear(year - 1)} className="rounded-lg px-3 py-1 text-slate-600 hover:bg-slate-100">‹</button>
            <span className="font-bold text-slate-800">{year}</span>
            <button type="button" aria-label="Later year" disabled={year >= Number(max.slice(0, 4))} onClick={() => setYear(year + 1)}
              className="rounded-lg px-3 py-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30">›</button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {SHORT.map((name, n) => {
              const m = `${year}-${String(n + 1).padStart(2, "0")}`;
              const on = picked.includes(m);
              const later = m > max;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={on}
                  disabled={later}
                  onClick={() => toggle(m)}
                  className={`rounded-lg py-2 text-xs ${on ? "bg-[#1E4620] font-bold text-white" : "border border-slate-200 text-slate-700 hover:bg-slate-100"} disabled:cursor-not-allowed disabled:opacity-30`}
                >
                  {name}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {picked.length ? billMonthsLabel(picked) : "Tap each month the bill covers. Use ‹ › for another year."}
            {picked.length > 0 && (
              <button type="button" onClick={() => { setFull(false); savePicked([]); }} className="ml-2 underline decoration-dotted hover:text-[#1E4620]">Clear</button>
            )}
          </p>
          {full && <p className="mt-1 text-xs text-amber-700">There is no room for more separate months. Use From – To, or send a second bill.</p>}
        </div>
      )}
    </div>
  );
}
