import type { ReactNode } from "react";

/** The same heading on every DR page: a small label, the title, a line of help, and room for buttons. */
const DrPageHeader = ({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) => (
  <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      {eyebrow && (
        <p className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A8843F]">
          <span className="h-px w-5 bg-[#C5A059]" />
          {eyebrow}
        </p>
      )}
      <h1 className="font-serif text-2xl font-bold text-[#1a3a32] sm:text-3xl">{title}</h1>
      {description && <p className="mt-1.5 max-w-2xl text-sm text-slate-500">{description}</p>}
    </div>
    {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
  </header>
);

export default DrPageHeader;
