/**
 * Hull storage: a grid you fit your catch into, Dredge-style. Every fish takes up a polyomino footprint decided by its weight (a sardine is
 * one cell, a great white eight), it can be turned in quarter steps, and the hull's grid grows with hull upgrades. Pure geometry: Progress
 * stores where each fish is, the UI draws it.
 */
export type Cell = [number, number];
export type Rot = 0 | 1 | 2 | 3;

export interface Placement {
  x: number;
  y: number;
  rot: Rot;
}

/** what a fish needs to be placed: its base shape and where (if anywhere) it currently sits */
export interface Shaped {
  id: string;
  cells: Cell[];
  x: number;
  y: number;
  rot: number;
}

/** weight thresholds (kg) -> number of cells */
const WEIGHT_STEPS: [number, number][] = [[0.3, 1], [1.2, 2], [4, 3], [12, 4], [40, 5], [120, 6], [350, 8], [800, 9]];
export function cellsForWeight(kg: number): number {
  for (const [limit, n] of WEIGHT_STEPS) if (kg < limit) return n;
  return 12;
}

const S = (rows: string[]): Cell[] => {
  const out: Cell[] = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => c === '#' && out.push([x, y])));
  return out;
};

/** the shapes available for each size; the first is the straight one */
const SHAPES: Record<number, Cell[][]> = {
  1: [S(['#'])],
  2: [S(['##'])],
  3: [S(['###']), S(['#.', '##'])],
  4: [S(['####']), S(['#.', '#.', '##']), S(['###', '.#.']), S(['.##', '##.']), S(['##', '##'])],
  5: [S(['#####']), S(['#.', '#.', '#.', '##']), S(['##', '##', '#.'])],
  6: [S(['###', '###']), S(['##..', '.##.', '..##'])],
  8: [S(['####', '####']), S(['###', '#.#', '###'])],
  9: [S(['###', '###', '###'])],
  12: [S(['####', '####', '####'])],
};

/** long, thin creatures always get the straight shape */
const STRAIGHT = new Set(['eel', 'fire-eel', 'magma-serpent', 'arowana', 'swordfish', 'narwhal', 'wolffish']);

/** The base shape for a fish: stable for a species and size class (a hash of the species id picks among the shapes of that size). */
export function shapeFor(speciesId: string, weightKg: number): Cell[] {
  const options = SHAPES[cellsForWeight(weightKg)];
  if (STRAIGHT.has(speciesId)) return options[0].map((c) => [...c] as Cell);
  let h = 7;
  for (const ch of speciesId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return options[h % options.length].map((c) => [...c] as Cell);
}

export const bounds = (cells: readonly Cell[]): { w: number; h: number } => ({
  w: Math.max(0, ...cells.map((c) => c[0])) + 1,
  h: Math.max(0, ...cells.map((c) => c[1])) + 1,
});

/** the shape turned `rot` quarter-turns clockwise, moved back so its top-left corner is (0,0) */
export function rotate(cells: readonly Cell[], rot: number): Cell[] {
  let cur: Cell[] = cells.map((c) => [c[0], c[1]] as Cell);
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) {
    const { h } = bounds(cur);
    cur = cur.map(([x, y]) => [h - 1 - y, x] as Cell);
  }
  const minX = Math.min(...cur.map((c) => c[0]));
  const minY = Math.min(...cur.map((c) => c[1]));
  return cur.map(([x, y]) => [x - minX, y - minY] as Cell);
}

/** the grid cells a fish covers when its (rotated) shape's top-left corner is at (x, y) */
export const footprint = (cells: readonly Cell[], x: number, y: number, rot: number): Cell[] => rotate(cells, rot).map(([cx, cy]) => [cx + x, cy + y] as Cell);

const key = (x: number, y: number): string => `${x},${y}`;

/** every grid cell taken by placed fish, optionally leaving one out (the one being moved) */
export function occupied(items: readonly Shaped[], except?: string): Set<string> {
  const set = new Set<string>();
  for (const it of items) {
    if (it.id === except || it.x < 0 || it.y < 0) continue;
    for (const [cx, cy] of footprint(it.cells, it.x, it.y, it.rot)) set.add(key(cx, cy));
  }
  return set;
}

/** can this shape sit at (x, y), turned `rot`, inside a cols x rows grid, without touching anything in `taken`? */
export function fits(cols: number, rows: number, taken: ReadonlySet<string>, cells: readonly Cell[], x: number, y: number, rot: number): boolean {
  for (const [cx, cy] of footprint(cells, x, y, rot)) {
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows || taken.has(key(cx, cy))) return false;
  }
  return true;
}

/** the rotations that give a different outline (a domino has two, a square one) */
export function distinctRotations(cells: readonly Cell[]): Rot[] {
  const seen = new Set<string>();
  const out: Rot[] = [];
  for (const r of [0, 1, 2, 3] as Rot[]) {
    const sig = rotate(cells, r).map((c) => key(c[0], c[1])).sort().join('|');
    if (!seen.has(sig)) {
      seen.add(sig);
      out.push(r);
    }
  }
  return out;
}

/** The first spot (reading top-to-bottom, left-to-right, trying each distinct turn) where the shape fits, or null. */
export function autoPlace(cols: number, rows: number, items: readonly Shaped[], cells: readonly Cell[], except?: string): Placement | null {
  const taken = occupied(items, except);
  const rots = distinctRotations(cells);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      for (const rot of rots) if (fits(cols, rows, taken, cells, x, y, rot)) return { x, y, rot };
    }
  }
  return null;
}

/**
 * Re-pack everything from scratch, biggest first, to squeeze the most in. Returns a placement for every id, or null if it cannot all fit.
 * (A simple greedy: it will not always find a packing that exists, but it is a good "tidy up".)
 */
export function repack(cols: number, rows: number, items: readonly Pick<Shaped, 'id' | 'cells'>[]): Map<string, Placement> | null {
  const order = [...items].sort((a, b) => b.cells.length - a.cells.length || bounds(b.cells).w * bounds(b.cells).h - bounds(a.cells).w * bounds(a.cells).h);
  const placed: Shaped[] = [];
  const out = new Map<string, Placement>();
  for (const it of order) {
    const spot = autoPlace(cols, rows, placed, it.cells);
    if (!spot) return null;
    placed.push({ id: it.id, cells: it.cells, x: spot.x, y: spot.y, rot: spot.rot });
    out.set(it.id, spot);
  }
  return out;
}
