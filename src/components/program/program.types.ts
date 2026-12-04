// What GET /agenda sends (see server/src/features/jconference/jc.agenda.core.ts).

export type SessionType = "plenary" | "panel" | "breakout" | "break";

export interface AgendaSpeaker {
  name: string;
  initials: string;
  /** The bio to open in the BIO tab, when the speaker matches one */
  bioId: string | null;
  /** The speaker's office or part in this session ("Chief Registrar of the Judiciary") */
  role: string | null;
}

export interface AgendaSession {
  id: string;
  start: string; // "09:00"
  end: string;
  title: string;
  type: SessionType;
  venue: string | null;
  description: string | null;
  /** Who chairs the session */
  chair: string | null;
  segment?: string | null;
  audience: "all" | "judge" | "dr";
  presentationId: string | null;
  speakers: AgendaSpeaker[];
  /** Worked out on the server in Nairobi time */
  isLive: boolean;
}

export interface AgendaDay {
  dayNumber: number;
  date: string; // "2026-12-07"
  label: string; // "Monday 7 December"
  short: string; // "Mon 7 Dec"
  sessions: AgendaSession[];
}

export interface AgendaResponse {
  eventTitle: string;
  theme: string;
  status: "draft" | "published";
  /** Who sees it once it is published */
  viewers: "all" | "judge" | "dr";
  pdfUrl: string | null;
  now: { date: string; minutes: number };
  days: AgendaDay[];
}

export type TypeFilter = "all" | "plenary" | "panel" | "breakout";
