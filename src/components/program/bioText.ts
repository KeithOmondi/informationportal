// The small set of formatting a biography may use. Kept deliberately simple, so it can be typed or pasted:
//   ## Subheading
//   ### Small subheading
//   **bold words**  *italic words*  ***both***
//   > a line in a shaded box (a small subheading and text can go inside)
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
  | { kind: "subheading"; text: string }
  | { kind: "box"; blocks: BioBlock[] }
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
    // Text pasted from Word has one line per paragraph, with no empty line between. A line that ends a sentence
    // is therefore the end of its paragraph; any other line break is kept as it is.
    let paragraph: string[] = [];
    text.forEach((line, n) => {
      paragraph.push(line);
      if (n === text.length - 1 || /[.!?]["'”’)*]*$/.test(line)) {
        blocks.push({ kind: "text", text: paragraph.join("\n") });
        paragraph = [];
      }
    });
    text = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      continue;
    }

    if (trimmed.startsWith(">")) {
      flush();
      const inside: string[] = [];
      for (; i < lines.length && lines[i]!.trim().startsWith(">"); i++) inside.push(lines[i]!.trim().replace(/^>\s?/, ""));
      i--;
      blocks.push({ kind: "box", blocks: parseBio(inside.join("\n")) });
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

    if (trimmed.startsWith("### ")) {
      flush();
      blocks.push({ kind: "subheading", text: trimmed.slice(4).trim() });
      continue;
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

// ─── The buttons above a text box ───────────────────────────────────────────

export const BIO_TOOLS = ["Bold", "Italic", "Small heading", "Subheading", "Shaded box", "Bulleted list", "Table"] as const;
export type BioTool = (typeof BIO_TOOLS)[number];

const EXAMPLES: Record<BioTool, string> = {
  Bold: "**bold words**",
  Italic: "*italic words*",
  "Small heading": "### Small heading",
  Subheading: "## Subheading",
  "Shaded box": "> ### About the organisation\n> *A few words about it.*",
  "Bulleted list": "- First point\n- Second point",
  Table: "Year | Award\n---\n2026 | Name of the award\n2025 | Name of the award",
};
const PREFIX: Partial<Record<BioTool, string>> = { "Small heading": "### ", Subheading: "## ", "Shaded box": "> ", "Bulleted list": "- " };

/**
 * What the text becomes when a button is pressed with the cursor (or a selection) at from–to, and what to select
 * afterwards. Selected words are formatted; with nothing selected an example is put in to type over.
 */
export function applyBioTool(text: string, from: number, to: number, tool: BioTool): { text: string; from: number; to: number } {
  const put = (a: number, b: number, piece: string) => ({ text: text.slice(0, a) + piece + text.slice(b), from: a, to: a + piece.length });
  const chosen = text.slice(from, to);

  if (chosen.trim() && (tool === "Bold" || tool === "Italic")) {
    const mark = tool === "Bold" ? "**" : "*";
    // line by line, with the marks kept against the words (a double-click often picks up the space after one)
    return put(from, to, chosen.split("\n").map((l) => l.replace(/^(\s*)(.*?\S)(\s*)$/, `$1${mark}$2${mark}$3`)).join("\n"));
  }

  const prefix = PREFIX[tool];
  if (chosen.trim() && prefix) {
    // whole lines, even when only part of one was selected
    const start = text.lastIndexOf("\n", from - 1) + 1;
    const next = text.indexOf("\n", to);
    const end = next < 0 ? text.length : next;
    return put(start, end, text.slice(start, end).split("\n").map((l) => (l.trim() || tool === "Shaded box" ? prefix + l : l)).join("\n"));
  }

  const example = EXAMPLES[tool];
  if (tool === "Bold" || tool === "Italic") return put(from, to, example);
  // anything that fills whole lines starts on a fresh one, with an empty line around it
  const before = text.slice(0, from);
  const after = text.slice(to);
  const lead = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const tail = !after || after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
  return { text: before + lead + example + tail + after, from: from + lead.length, to: from + lead.length + example.length };
}
