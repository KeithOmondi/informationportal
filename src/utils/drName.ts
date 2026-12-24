// How a deputy registrar's name is shown: "Hon." once, whether or not the stored name already has it.

const HON = /^\s*hon\.?\s+/i;

/** The name without a leading "Hon." */
export const bareName = (name?: string | null): string => (name ?? "").replace(HON, "").trim();

/** The name with "Hon." in front, once. */
export const honName = (name?: string | null): string => {
  const bare = bareName(name);
  return bare ? `Hon. ${bare}` : "Hon. Deputy Registrar";
};

/** Two initials for the avatar, from the name without "Hon." */
export const initials = (name?: string | null): string => {
  const parts = bareName(name).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "DR";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
};
