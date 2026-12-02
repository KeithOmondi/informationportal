import { useEffect, useState } from "react";
import { api } from "../api/axios";

interface Conference {
  title: string;
  theme: string;
}

const EMPTY: Conference = { title: "", theme: "" };

/**
 * The title and theme of the current conference, as the super admin has set them. Empty strings until they load
 * or when none is set, so callers write `title || fallback`.
 */
export function useConference(): Conference {
  const [info, setInfo] = useState<Conference>(EMPTY);

  useEffect(() => {
    let alive = true;
    api
      .get<Partial<Conference>>("/conference")
      .then((res) => alive && setInfo({ title: res.data.title ?? "", theme: res.data.theme ?? "" }))
      .catch(() => undefined); // nothing is shown meanwhile
    return () => {
      alive = false;
    };
  }, []);

  return info;
}
