import type { AgendaSession } from "./program.types";
import { BreakRow, SessionCard } from "./SessionRow";

interface Props {
  sessions: AgendaSession[];
  openId: string | null;
  onToggle: (id: string) => void;
  onOpenBio: (bioId: string) => void;
  onOpenPresentation: (id: string) => void;
}

/** The day's sessions as a timeline: breaks are single muted lines, everything else is a card. */
export default function ProgramTimeline({ sessions, openId, onToggle, onOpenBio, onOpenPresentation }: Props) {
  return (
    <ol className="m-0 list-none p-0">
      {sessions.map((s, i) =>
        s.type === "break" ? (
          <BreakRow key={s.id} session={s} isFirst={i === 0} isLast={i === sessions.length - 1} />
        ) : (
          <SessionCard
            key={s.id}
            session={s}
            isFirst={i === 0}
            isLast={i === sessions.length - 1}
            open={openId === s.id}
            onToggle={() => onToggle(s.id)}
            onOpenBio={onOpenBio}
            onOpenPresentation={onOpenPresentation}
          />
        )
      )}
    </ol>
  );
}
