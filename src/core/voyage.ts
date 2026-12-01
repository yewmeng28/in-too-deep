/**
 * Sailing home with a heavy catch takes longer. The time grows with the weight of the cargo in the hull (a square-root curve, so the first
 * kilos hurt most), is shortened by a faster boat, and by the Tailwind research. An empty hull sails home at once.
 */
export const VOYAGE_BASE_S = 1.5;
export const VOYAGE_MAX_S = 18;

/** seconds to sail home with `weightKg` in the hull (0 = no wait) in a boat of the given speed (1 = rowboat), with the research multiplier */
export function homeTravelSeconds(weightKg: number, boatSpeed: number, researchMult = 1): number {
  if (!(weightKg > 0)) return 0;
  const raw = Math.min(VOYAGE_MAX_S, VOYAGE_BASE_S + 2.2 * Math.sqrt(weightKg / 10));
  const secs = (raw / Math.max(0.1, boatSpeed)) * Math.max(0.1, researchMult);
  return Math.max(1, Math.round(secs * 10) / 10);
}
