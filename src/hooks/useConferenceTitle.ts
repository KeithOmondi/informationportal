import { useEffect, useState } from "react";
import { api } from "../api/axios";

/**
 * The title of the current conference, as the super admin has set it. '' until it loads or when none is set, so
 * callers write `title || fallback`.
 */
export function useConferenceTitle(): string {
  const [title, setTitle] = useState("");

  useEffect(() => {
    let alive = true;
    api
      .get<{ title: string }>("/conference")
      .then((res) => alive && setTitle(res.data.title ?? ""))
      .catch(() => undefined); // the program's own title is shown meanwhile
    return () => {
      alive = false;
    };
  }, []);

  return title;
}
