import type { AgendaDay, AgendaResponse, AgendaSession, TypeFilter } from "./program.types";

/** Today's day when the event is running, otherwise Day 1. */
export const defaultDayIndex = (data: AgendaResponse): number => {
  const today = data.days.findIndex((d) => d.date === data.now.date);
  return today >= 0 ? today : 0;
};

interface Filters {
  type: TypeFilter;
  query: string;
}

/**
 * The sessions to show for a day. Breaks always stay, so the timeline still reads correctly; the filters
 * (type, search on title and speaker names) narrow the other sessions and combine.
 */
export function filterSessions(day: AgendaDay, f: Filters): AgendaSession[] {
  const q = f.query.trim().toLowerCase();
  return day.sessions.filter((s) => {
    if (s.type === "break") return true;
    if (f.type !== "all" && s.type !== f.type) return false;
    if (q && !(s.title.toLowerCase().includes(q) || s.speakers.some((p) => p.name.toLowerCase().includes(q)))) return false;
    return true;
  });
}

export const hasRealSessions = (sessions: AgendaSession[]) => sessions.some((s) => s.type !== "break");
