/** Captions are typed by hand: quotes and stray spaces must not split an album in two */
export const albumOf = (p: { description?: string }) => (p.description ?? "").replace(/["“”]/g, "").replace(/\s+/g, " ").trim() || "Other photos";
