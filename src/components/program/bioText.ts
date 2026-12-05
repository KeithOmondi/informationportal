// The small set of formatting a biography may use. Kept deliberately simple, so it can be typed or pasted:
//   ## Subheading
//   **bold words**
//   - a bulleted line
//   Year | Award        a table: two or more lines with | between the cells (or pasted from Word or Excel).
//   ---                 a line of dashes under the first row makes it the header row.
//
// A copy of this file is in the other app (client/src/jconference/components and admin/src/components/program).

export interface BioPage {
  heading: string;
  body: string;
}

export type BioBlock =
  | { kind: "heading"; text: string }
  | { kind: "text"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "table"; header: string[] | null; rows: string[][] };

const isRule = (line: string) => line.includes("---") && /^[\s|:\-\t]+$/.test(line);
const isRow = (line: string) => line.includes("|") || line.trim().includes("\t");
const cells = (line: string) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split(/\||\t/).map((c) => c.trim());

export function parseBio(source: string): BioBlock[] {
  const lines = (source ?? "").replace(/\r/g, "").split("\n");
  const blocks: BioBlock[] = [];
  let text: string[] = [];
  const flush = () => {
    if (text.length) blocks.push({ kind: "text", text: text.join("\n") });
    text = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      continue;
    }

    if (isRow(line)) {
      let end = i;
      while (end < lines.length && lines[end]!.trim() && (isRow(lines[end]!) || isRule(lines[end]!))) end++;
      const run = lines.slice(i, end);
      // one line with a | in it is just a sentence
      if (run.length > 1) {
        flush();
        const hasHeader = isRule(run[1]!);
        const rows = run.filter((l) => !isRule(l)).map(cells);
        blocks.push({ kind: "table", header: hasHeader ? rows[0]! : null, rows: hasHeader ? rows.slice(1) : rows });
        i = end - 1;
        continue;
      }
    }

    if (trimmed.startsWith("## ")) {
      flush();
      blocks.push({ kind: "heading", text: trimmed.slice(3).trim() });
      continue;
    }

    const bullet = trimmed.match(/^(?:[-•]\s+)(.*)$/);
    if (bullet) {
      flush();
      const last = blocks[blocks.length - 1];
      if (last?.kind === "list") last.items.push(bullet[1]!);
      else blocks.push({ kind: "list", items: [bullet[1]!] });
      continue;
    }

    text.push(trimmed);
  }
  flush();
  return blocks;
}
