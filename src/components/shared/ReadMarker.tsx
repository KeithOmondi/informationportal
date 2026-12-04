// Placed under a notice's text: once the reader has had it on screen for a moment, the server is told, so the
// registry can see how many have read it. Draws nothing.

import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../../store/store";
import { api } from "../../api/axios";

// Already reported since the page was loaded
const reported = new Set<string>();

export default function ReadMarker({ noticeId, readBy }: { noticeId: string; readBy?: string[] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const userId = useSelector((state: RootState) => state.auth.user?._id);

  useEffect(() => {
    const el = ref.current;
    const key = `${userId}:${noticeId}`;
    if (!el || !userId || reported.has(key) || readBy?.includes(userId)) return;
    let timer: number | undefined;
    const watch = new IntersectionObserver(([entry]) => {
      window.clearTimeout(timer);
      if (!entry?.isIntersecting) return;
      timer = window.setTimeout(() => {
        reported.add(key);
        watch.disconnect();
        api.get(`/notices/${noticeId}`).catch(() => reported.delete(key));
      }, 1500);
    });
    watch.observe(el);
    return () => {
      window.clearTimeout(timer);
      watch.disconnect();
    };
  }, [noticeId, userId, readBy]);

  return <span ref={ref} aria-hidden="true" className="block h-px w-full" />;
}
