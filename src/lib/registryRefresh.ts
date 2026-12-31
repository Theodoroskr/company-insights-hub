/** Compare calendar dates in the visitor's local timezone, not a rolling 24 hours. */
export function wasRegistryRefreshedToday(cachedAt: string | null | undefined, now = new Date()): boolean {
  if (!cachedAt) return false;
  const refreshed = new Date(cachedAt);
  return refreshed.getFullYear() === now.getFullYear()
    && refreshed.getMonth() === now.getMonth()
    && refreshed.getDate() === now.getDate();
}