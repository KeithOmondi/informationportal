/** The heading of a special part of the day, as printed: a gold band with a dark green bar along its top */
export function SegmentBanner({ title }: { title: string }) {
  return (
    <div className="relative pt-1">
      <span aria-hidden="true" className="absolute inset-x-5 top-0 h-2.5 rounded-full bg-[#24473A]" />
      <h3 className="rounded-3xl bg-[#DBC77F] px-5 pb-3 pt-3.5 text-center text-[13px] font-extrabold uppercase italic leading-snug text-black sm:text-sm">{title}</h3>
    </div>
  );
}
