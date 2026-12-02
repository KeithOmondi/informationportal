import type { AgendaDay } from "./program.types";

interface Props {
  days: AgendaDay[];
  active: number;
  onChange: (index: number) => void;
  /** Today's date in Nairobi ("2026-12-08"): that day gets a dot */
  today?: string;
}

/** One button per day: "Day 1" over "Mon 7 Dec". Scrolls sideways on a phone; today's tab has a dot. */
export default function DayTabs({ days, active, onChange, today }: Props) {
  return (
    <div role="tablist" aria-label="Conference days" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
      {days.map((d, i) => {
        const selected = i === active;
        const isToday = d.date === today;
        return (
          <button
            key={d.date}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(i)}
            className={`relative flex min-w-[92px] shrink-0 flex-col items-start rounded-xl border px-4 py-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5D3A] ${
              selected
                ? "border-[#2F5D3A] bg-[#2F5D3A] text-white shadow-[0_4px_12px_rgba(47,93,58,0.25)]"
                : "border-[#E4E7E2] bg-white text-[#5F6B63] hover:border-[#B9C0B8]"
            }`}
          >
            <span className={`text-sm font-bold ${selected ? "text-white" : "text-[#1F2A22]"}`}>Day {d.dayNumber}</span>
            <span className={`text-xs ${selected ? "text-white/85" : ""}`}>{d.short}</span>
            {isToday && (
              <>
                <span aria-hidden="true" className={`absolute right-2.5 top-2.5 size-2 rounded-full ${selected ? "bg-[#9BD6A8]" : "bg-[#2F5D3A]"}`} />
                <span className="sr-only"> (today)</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
