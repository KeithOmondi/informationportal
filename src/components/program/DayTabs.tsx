import type { AgendaDay } from "./program.types";

interface Props {
  days: AgendaDay[];
  active: number;
  onChange: (index: number) => void;
}

/** One button per day: "Day 1" over "Mon 7 Dec". Scrolls sideways on a phone. */
export default function DayTabs({ days, active, onChange }: Props) {
  return (
    <div role="tablist" aria-label="Conference days" className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
      {days.map((d, i) => {
        const selected = i === active;
        return (
          <button
            key={d.date}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(i)}
            className={`flex min-w-24 shrink-0 flex-col items-start rounded-lg border px-4 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5D3A] ${
              selected ? "border-[#2F5D3A] bg-[#E8F0EA] text-[#2F5D3A]" : "border-[#E4E7E2] bg-white text-[#5F6B63] hover:border-[#C9CFC8]"
            }`}
          >
            <span className={`text-sm font-bold ${selected ? "text-[#2F5D3A]" : "text-[#1F2A22]"}`}>Day {d.dayNumber}</span>
            <span className="text-xs">{d.short}</span>
          </button>
        );
      })}
    </div>
  );
}
