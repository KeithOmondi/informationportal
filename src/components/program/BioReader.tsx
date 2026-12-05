// A biography as it is read: one page, or several with their headings on top and Back / Next below.
// Everything is drawn as ordinary text (never as HTML), so nothing typed into a bio can run.
//
// A copy of this file is in the other app (client/src/jconference/components and admin/src/components/program).

import { useState, type ReactNode } from "react";
import { parseBio, type BioBlock, type BioPage } from "./bioText";

// ***both***, **bold**, *italic* (a lone * with a space beside it is left as typed)
const inline = (text: string): ReactNode[] =>
  text.split(/(\*\*\*.+?\*\*\*|\*\*.+?\*\*|\*[^*\s](?:[^*]*[^*\s])?\*)/g).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith("***")) return <strong key={i} className="font-bold italic text-slate-900">{inline(part.slice(3, -3))}</strong>;
    if (part.startsWith("**")) return <strong key={i} className="font-bold text-slate-900">{inline(part.slice(2, -2))}</strong>;
    return <em key={i} className="italic">{inline(part.slice(1, -1))}</em>;
  });

function Formatted({ blocks }: { blocks: BioBlock[] }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-700 [overflow-wrap:anywhere]">
      {blocks.map((block, i) => {
        if (block.kind === "heading") return <h4 key={i} className="pt-2 font-serif text-base font-bold text-[#1E4620]">{inline(block.text)}</h4>;
        if (block.kind === "subheading") return <h5 key={i} className="pt-1 text-xs font-bold uppercase tracking-wide text-[#1E4620]">{inline(block.text)}</h5>;
        if (block.kind === "box") return <div key={i} className="rounded-lg border-l-4 border-[#C5A059] bg-slate-100 px-3.5 py-3 text-[13px]"><Formatted blocks={block.blocks} /></div>;
        if (block.kind === "text") return <p key={i} className="whitespace-pre-line">{inline(block.text)}</p>;
        if (block.kind === "list") {
          return (
            <ul key={i} className="list-disc space-y-2 pl-5 marker:text-[#C5A059]">
              {block.items.map((item, j) => <li key={j}>{inline(item)}</li>)}
            </ul>
          );
        }
        // A short first column (years, numbers) stays on one line
        const narrow = block.rows.every((r) => (r[0] ?? "").length <= 12);
        const first = (c: number) => (c === 0 && narrow ? "w-px whitespace-nowrap font-semibold text-slate-900" : "");
        return (
          <div key={i} className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-[13px] leading-snug">
              {block.header && (
                <thead className="bg-[#1E4620] text-white">
                  <tr>{block.header.map((h, c) => <th key={c} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
                </thead>
              )}
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r} className="border-t border-slate-100 align-top even:bg-slate-50">
                    {row.map((cell, c) => <td key={c} className={`px-3 py-2 ${first(c)}`}>{inline(cell)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

interface Props {
  description: string;
  pages?: BioPage[] | null;
  className?: string;
  padding?: string;
}

export default function BioReader({ description, pages, className = "", padding = "p-5" }: Props) {
  const all: BioPage[] = [{ heading: "Overview", body: description?.trim() || "No biography has been added yet." }, ...(pages ?? [])];
  const [picked, setPicked] = useState(0);
  const at = Math.min(picked, all.length - 1);
  const paged = all.length > 1;
  const step = "rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-30";

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      {paged && (
        <div role="tablist" aria-label="Pages" className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-slate-100 px-3 py-2.5">
          {all.map((p, i) => (
            <button key={i} type="button" role="tab" aria-selected={i === at} onClick={() => setPicked(i)}
              // The tab of the page being read stays in view, also when Next was used
              ref={i === at && i > 0 ? (el) => el?.scrollIntoView({ block: "nearest", inline: "nearest" }) : undefined}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${i === at ? "bg-[#1E4620] text-white" : "bg-slate-100 text-slate-600"}`}>
              {p.heading}
            </button>
          ))}
        </div>
      )}
      {/* A new key starts each page at its top */}
      <div key={at} className={`min-h-0 flex-1 overflow-y-auto ${padding}`}>
        {paged && at > 0 && <h3 className="mb-3 font-serif text-lg font-bold text-[#1E4620]">{all[at]!.heading}</h3>}
        <Formatted blocks={parseBio(all[at]!.body)} />
      </div>
      {paged && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 px-4 py-2.5">
          <button type="button" className={step} disabled={at === 0} onClick={() => setPicked(at - 1)}>← Back</button>
          <span className="text-xs text-slate-400">Page {at + 1} of {all.length}</span>
          <button type="button" className={step} disabled={at === all.length - 1} onClick={() => setPicked(at + 1)}>Next →</button>
        </div>
      )}
    </div>
  );
}
