// How many of the judge's air tickets are still unopened. Counted again on each page change.

import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { api } from "../../api/axios";

export const useNewTickets = () => {
  const [count, setCount] = useState(0);
  const { pathname } = useLocation();
  useEffect(() => {
    let live = true;
    api.get("/my-tickets").then(({ data }) => {
      if (live) setCount((data.data ?? []).filter((t: { opened: boolean }) => !t.opened).length);
    }).catch(() => {});
    return () => { live = false; };
  }, [pathname]);
  return count;
};
