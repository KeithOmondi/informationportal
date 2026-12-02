import { Search } from "lucide-react";
import type { TypeFilter } from "./program.types";

const CHIPS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "plenary", label: "Plenary" },
  { value: "panel", label: "Panel" },
  { value: "breakout", label: "Breakout" },
];

interface Props {
  query: string;
  onQuery: (q: string) => void;
  type: TypeFilter;
  onType: (t: TypeFilter) => void;
}

/** Search on session or speaker, and one type chip at a time. */
export default function ProgramFilters({ query, onQuery, type, onType }: Props) {
  return (
    <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
      <label className="relative w-full sm:w-85">
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6E7872]" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search session or speaker"
          aria-label="Search session or speaker"
          autoComplete="off"
          className="w-full rounded-lg border border-[#E4E7E2] bg-white py-2 pl-9 pr-3 text-sm text-[#1F2A22] outline-none placeholder:text-[#6E7872] focus:border-[#2F5D3A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2F5D3A]"
        />
      </label>
      <div role="group" aria-label="Filter by session type" className="flex flex-wrap gap-1.5">
        {CHIPS.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-pressed={type === c.value}
            onClick={() => onType(c.value)}
            className={`rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5D3A] ${
              type === c.value ? "border-[#2F5D3A] bg-[#2F5D3A] text-white" : "border-[#E4E7E2] bg-white text-[#5F6B63] hover:border-[#C9CFC8]"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}
