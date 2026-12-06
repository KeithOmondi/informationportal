// src/utils/billMonth.ts
//
// The month a utility bill is for. It is kept as text on the bill (period_raw): "Jul 2026", or
// "May 2026 - Sep 2026" when one bill covers a run of months, or "Jan, Mar, Dec 2026" when the months are picked
// one by one. The server reads the same forms to filter reports.
//
// Copies of this file are in client/src/utils, admin/src/lib and server/src/utils: keep them the same (the server
// copy also has readBillMonth at the end).

const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const PATTERN = new RegExp(`^${MONTH}(?: +(20\\d{2}))?(?: *(?:-|–|to) *${MONTH}(?: +(20\\d{2}))?)?$`, 'i');

export const NO_MONTH = 'Month not set';

/** First and last month as "YYYY-MM". `months` is there only when the months were picked one by one. */
export interface BillMonth { from: string; to: string; months?: string[] }

/** The longest month text a bill can hold */
export const MAX_TEXT = 50;

const ABBR = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)';
const GROUP = `${ABBR}(?:, *${ABBR})* +20\\d{2}`;
const LIST = new RegExp(`^${GROUP}(?:, *${GROUP})*$`, 'i');

const key = (name: string, year: string) =>
  `${year}-${String(NAMES.findIndex((n) => n.toLowerCase() === name.slice(0, 3).toLowerCase()) + 1).padStart(2, '0')}`;

/** Reads a label that names its month and year. Dates and "Period 7" are not guessed at. */
export function parseBillMonth(label: string | null | undefined): BillMonth | null {
  const text = (label ?? '').trim();
  if (LIST.test(text)) {
    const months: string[] = [];
    for (const g of text.matchAll(/((?:[a-z]{3}(?:, *)?)+) +(20\d{2})/gi)) {
      for (const name of g[1]!.match(/[a-z]{3}/gi)!) months.push(key(name, g[2]!));
    }
    const sorted = [...new Set(months)].sort();
    return { from: sorted[0]!, to: sorted[sorted.length - 1]!, months: sorted };
  }
  const m = PATTERN.exec(text);
  if (!m) return null;
  const [, a, ay, b, by] = m;
  if (!b) return ay ? { from: key(a, ay), to: key(a, ay) } : null;
  if (!by) return null;
  return { from: key(a, ay || by), to: key(b, by) };
}

const one = (month: string) => `${NAMES[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

/** The text saved for the chosen month, or months */
export const billMonthLabel = (from: string, to?: string) => (to && to > from ? `${one(from)} - ${one(to)}` : one(from));

/** The text saved for months picked one by one: the year once after each group, e.g. "Jan, Mar, Dec 2026" */
export function billMonthsLabel(months: string[]): string {
  const sorted = [...new Set(months)].sort();
  if (sorted.length === 1) return one(sorted[0]!);
  const groups: string[] = [];
  let year = '';
  let names: string[] = [];
  const close = () => { if (names.length) groups.push(`${names.join(', ')} ${year}`); };
  for (const m of sorted) {
    if (m.slice(0, 4) !== year) { close(); year = m.slice(0, 4); names = []; }
    names.push(NAMES[Number(m.slice(5, 7)) - 1]!);
  }
  close();
  return groups.join(', ');
}

/** Every month a bill covers as "YYYY-MM", for filtering (a run is capped at five years) */
export function monthsCovered(month: BillMonth | null): string[] {
  if (!month) return [];
  if (month.months) return month.months;
  const out: string[] = [];
  let y = Number(month.from.slice(0, 4));
  let mo = Number(month.from.slice(5, 7));
  while (`${y}-${String(mo).padStart(2, '0')}` <= month.to && out.length < 60) {
    out.push(`${y}-${String(mo).padStart(2, '0')}`);
    if (++mo > 12) { mo = 1; y++; }
  }
  return out;
}

/** The number the bill record also keeps: the calendar month, 1 to 12 */
export const monthNumber = (month: string) => Number(month.slice(5, 7));

/** What to show for a bill. Older text that names no month is shown as it was typed. */
export function billMonthText(label: string | null | undefined): string {
  const raw = (label ?? '').trim();
  const month = parseBillMonth(raw);
  if (month) return month.months ? billMonthsLabel(month.months) : billMonthLabel(month.from, month.to);
  return !raw || /^(period *\d+|new item|unknown)$/i.test(raw) ? NO_MONTH : raw;
}
