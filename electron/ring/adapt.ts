/** The application in front, by the name its ring or profile is saved under; null where it has none. */
export function appInFront(ids: string[], names: Map<string, string>, wanted: string[]): string | null {
  // By the system's id, else by the name itself, for programs added by hand.
  return ids.map((id) => names.get(id.toLowerCase()) ?? wanted.find((w) => w.toLowerCase() === id.toLowerCase()))
    .find((name) => name !== undefined && wanted.includes(name)) ?? null;
}
