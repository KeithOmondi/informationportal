import type { ReactNode } from "react";

interface Props {
  icon: ReactNode;
  title: string;
  hint?: string;
}

export default function EmptyState({ icon, title, hint }: Props) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-16 text-center text-[#6E7872]">
      <div className="mb-3 text-slate-300">{icon}</div>
      <p className="text-sm font-bold text-slate-500">{title}</p>
      {hint && <p className="mt-1 text-xs">{hint}</p>}
    </div>
  );
}
