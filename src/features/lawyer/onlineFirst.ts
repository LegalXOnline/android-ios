/**
 * Who can take a call now, not who is rated highest: Bar Council rules allow a
 * listing, not a ranking.
 *
 * Ties break on the account id, which says nothing about the advocate. They
 * cannot be left as they arrive, because the API sends highest rating first.
 * The website's directory uses the same order (lib/lawyerSort.ts there).
 */
export function onlineFirst<T extends { id: string; is_available_now: boolean }>(lawyers: readonly T[]): T[] {
  return [...lawyers].sort(
    (a, b) =>
      Number(b.is_available_now) - Number(a.is_available_now) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}
