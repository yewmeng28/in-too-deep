import { describe, expect, it } from 'vitest';
import { ALL_SPECIES } from '../src/core/fishData';
import type { CatchResult } from '../src/core/fishingTypes';
import { HOLDS, Progress } from '../src/core/progression';
import { autoPlace, bounds, cellsForWeight, distinctRotations, fits, footprint, occupied, repack, rotate, shapeFor, type Cell, type Shaped } from '../src/core/hull';

const item = (id: string, cells: Cell[], x = -1, y = -1, rot = 0): Shaped => ({ id, cells, x, y, rot });

describe('how big a fish is', () => {
  it('takes more cells the heavier it is, from one to twelve', () => {
    expect(cellsForWeight(0.1)).toBe(1);
    expect(cellsForWeight(1)).toBe(2);
    expect(cellsForWeight(3)).toBe(3);
    expect(cellsForWeight(10)).toBe(4);
    expect(cellsForWeight(30)).toBe(5);
    expect(cellsForWeight(100)).toBe(6);
    expect(cellsForWeight(300)).toBe(8);
    expect(cellsForWeight(700)).toBe(9);
    expect(cellsForWeight(1500)).toBe(12);
    let last = 0;
    for (const kg of [0.05, 0.5, 2, 8, 25, 80, 200, 500, 1000]) {
      const n = cellsForWeight(kg);
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
  });

  it('every shape is connected, has the right number of cells, and is anchored at the origin', () => {
    for (const s of ALL_SPECIES) {
      for (const kg of [s.weightRangeKg[0], (s.weightRangeKg[0] + s.weightRangeKg[1]) / 2, s.weightRangeKg[1]]) {
        const cells = shapeFor(s.id, kg);
        expect(cells.length, `${s.id} ${kg}`).toBe(cellsForWeight(kg));
        expect(Math.min(...cells.map((c) => c[0]))).toBe(0);
        expect(Math.min(...cells.map((c) => c[1]))).toBe(0);
        // connectivity (flood fill)
        const set = new Set(cells.map((c) => `${c[0]},${c[1]}`));
        const seen = new Set<string>([`${cells[0][0]},${cells[0][1]}`]);
        const stack = [cells[0]];
        while (stack.length) {
          const [x, y] = stack.pop()!;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const k = `${x + dx},${y + dy}`;
            if (set.has(k) && !seen.has(k)) {
              seen.add(k);
              stack.push([x + dx, y + dy]);
            }
          }
        }
        expect(seen.size, `${s.id} is one piece`).toBe(cells.length);
      }
    }
  });

  it('the same species and size always give the same shape, and thin fish stay straight', () => {
    expect(shapeFor('perch', 2)).toEqual(shapeFor('perch', 2));
    const eel = bounds(shapeFor('eel', 2.5));
    expect(Math.min(eel.w, eel.h)).toBe(1);
  });

  it('the biggest fish of every species can be placed in the smallest hull, so no catch is un-storable', () => {
    for (const s of ALL_SPECIES) {
      const cells = shapeFor(s.id, s.weightRangeKg[1]);
      expect(autoPlace(6, 3, [], cells), s.id).not.toBeNull();
    }
  });
});

describe('turning a shape', () => {
  const L: Cell[] = [[0, 0], [0, 1], [1, 1]];
  it('a quarter turn swaps width and height, four turns come back, and it stays at the origin', () => {
    expect(bounds(rotate(L, 0))).toEqual({ w: 2, h: 2 });
    const bar: Cell[] = [[0, 0], [1, 0], [2, 0]];
    expect(bounds(rotate(bar, 1))).toEqual({ w: 1, h: 3 });
    expect(rotate(L, 4)).toEqual(L);
    for (const r of [0, 1, 2, 3]) expect(Math.min(...rotate(L, r).map((c) => c[0]))).toBe(0);
    expect(rotate(L, 1)).toHaveLength(3);
  });

  it('knows which turns actually look different', () => {
    expect(distinctRotations([[0, 0]])).toHaveLength(1);
    expect(distinctRotations([[0, 0], [1, 0]])).toHaveLength(2);
    expect(distinctRotations([[0, 0], [1, 0], [0, 1], [1, 1]])).toHaveLength(1);
    expect(distinctRotations(L)).toHaveLength(4);
  });
});

describe('placing in the grid', () => {
  const dom: Cell[] = [[0, 0], [1, 0]];
  it('fits only inside the grid and not over another fish', () => {
    expect(fits(3, 2, new Set(), dom, 0, 0, 0)).toBe(true);
    expect(fits(3, 2, new Set(), dom, 2, 0, 0)).toBe(false); // sticks out the right
    expect(fits(3, 2, new Set(), dom, 2, 0, 1)).toBe(true); // turned, it is 1 wide and 2 tall
    expect(fits(3, 2, new Set(), dom, -1, 0, 0)).toBe(false);
    expect(fits(3, 2, new Set(['1,0']), dom, 0, 0, 0)).toBe(false);
  });

  it('autoPlace takes the first free spot, turns a fish to fit, and says no when there is none', () => {
    expect(autoPlace(3, 2, [], dom)).toEqual({ x: 0, y: 0, rot: 0 });
    const a = item('a', dom, 0, 0, 0);
    // reading left to right, top to bottom, the first gap is the top-right column, so the domino is turned upright to fit it
    expect(autoPlace(3, 2, [a], dom)).toEqual({ x: 2, y: 0, rot: 1 });
    // a 1-wide gap on the right needs the domino turned upright
    const wall = item('w', [[0, 0], [1, 0], [0, 1], [1, 1]], 0, 0, 0);
    expect(autoPlace(3, 2, [wall], dom)).toEqual({ x: 2, y: 0, rot: 1 });
    const full = item('f', [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], 0, 0, 0);
    expect(autoPlace(3, 2, [full], [[0, 0]])).toBeNull();
  });

  it('can ignore the fish that is being moved', () => {
    const a = item('a', dom, 0, 0, 0);
    expect(autoPlace(2, 1, [a], dom, 'a')).toEqual({ x: 0, y: 0, rot: 0 });
    expect(occupied([a], 'a').size).toBe(0);
    expect(occupied([a]).size).toBe(2);
    expect(footprint(dom, 1, 1, 0)).toEqual([[1, 1], [2, 1]]);
  });

  it('ignores fish that are not placed', () => {
    expect(occupied([item('u', dom)]).size).toBe(0);
  });
});

describe('tidying up (repack)', () => {
  it('fits a mixed catch that was scattered badly, and refuses what cannot fit at all', () => {
    const fishes = [
      item('big', [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]),
      item('l', [[0, 0], [0, 1], [1, 1]]),
      item('bar', [[0, 0], [1, 0], [2, 0]]),
      item('dot', [[0, 0]]),
    ];
    const p = repack(5, 3, fishes);
    expect(p).not.toBeNull();
    // the result really is a valid packing
    const placed = fishes.map((f) => ({ ...f, ...p!.get(f.id)! }));
    const taken = new Set<string>();
    for (const f of placed) {
      for (const [cx, cy] of footprint(f.cells, f.x, f.y, f.rot)) {
        expect(cx >= 0 && cy >= 0 && cx < 5 && cy < 3).toBe(true);
        expect(taken.has(`${cx},${cy}`)).toBe(false);
        taken.add(`${cx},${cy}`);
      }
    }
    expect(repack(2, 2, fishes)).toBeNull();
    expect(repack(3, 3, [])).toEqual(new Map());
  });
});

// ------------------------------------------------------------------ the hull in the game state
const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const catchOf = (speciesId: string, weightKg: number): CatchResult => ({ speciesId, speciesName: speciesId, weightKg, hookQuality: 'GOOD', spriteKey: `fish-${speciesId}`, tier: 1, rarity: 'COMMON' });
const cellsOf = (p: Progress) => p.hold.reduce((a, h) => a + h.cells.length, 0);

describe('the hull grid in the game', () => {
  it('stows each catch on the grid at the first spot, with its footprint, and never overlaps', () => {
    const p = new Progress(store());
    for (let i = 0; i < 6; i++) p.recordCatch(catchOf(['perch', 'carp', 'catfish', 'eel'][i % 4], 1 + i));
    expect(p.hold.length).toBeGreaterThan(2);
    const taken = new Set<string>();
    for (const h of p.hold) {
      expect(h.x).toBeGreaterThanOrEqual(0);
      for (const [cx, cy] of footprint(h.cells, h.x, h.y, h.rot)) {
        expect(cx < p.holdCols && cy < p.holdRows).toBe(true);
        expect(taken.has(`${cx},${cy}`)).toBe(false);
        taken.add(`${cx},${cy}`);
      }
    }
    expect(p.usedCells).toBe(cellsOf(p));
    expect(p.freeCells).toBe(p.holdCapacity - p.usedCells);
  });

  it('a big fish takes more room than a small one', () => {
    const p = new Progress(store());
    const small = p.recordCatch(catchOf('sardine', 0.1));
    const big = p.recordCatch(catchOf('swordfish', 60));
    expect(big.cells.length).toBeGreaterThan(small.cells.length);
  });

  it('a catch with no room waits on deck: it is counted, can be placed after making room, and is let go by the next catch', () => {
    const p = new Progress(store());
    for (let i = 0; i < p.holdCapacity; i++) p.recordCatch(catchOf('sardine', 0.1));
    const shark = p.recordCatch(catchOf('great-white', 300));
    expect(shark.kept).toBe(false);
    expect(p.pending?.id).toBe(shark.id);
    expect(p.placePending(0, 0, 0)).toMatchObject({ ok: false }); // the hull is full
    // sell enough small fish to make a 2x4 hole, then place it
    for (const h of [...p.hold].filter((x) => x.y <= 3 && x.x <= 3)) p.sellItem(h.id);
    expect(p.placePending(0, 0, 0)).toEqual({ ok: true }); // (a 4-wide, 3-tall hole: the shark's shape fits as it is)
    expect(p.pending).toBeNull();
    expect(p.hold.some((h) => h.id === shark.id)).toBe(true);
    // a fresh unplaceable catch replaces an unresolved one
    const hold = new Progress(store());
    for (let i = 0; i < hold.holdCapacity; i++) hold.recordCatch(catchOf('sardine', 0.1));
    const first = hold.recordCatch(catchOf('sardine', 0.1));
    const second = hold.recordCatch(catchOf('sardine', 0.1));
    expect(first.kept || second.kept).toBe(false);
    expect(hold.pending?.id).toBe(second.id);
    expect(hold.dropPending()).toBe(true);
    expect(hold.dropPending()).toBe(false);
  });

  it('moving a fish needs a free, in-grid spot; a bad move changes nothing', () => {
    const p = new Progress(store());
    const a = p.recordCatch(catchOf('sardine', 0.1));
    const b = p.recordCatch(catchOf('sardine', 0.1));
    const before = { ...p.hold.find((h) => h.id === a.id)! };
    expect(p.moveInHull(a.id, b.x, b.y, 0)).toMatchObject({ ok: false }); // onto the other fish
    expect(p.moveInHull(a.id, 99, 0, 0)).toMatchObject({ ok: false });
    expect(p.hold.find((h) => h.id === a.id)).toMatchObject({ x: before.x, y: before.y });
    expect(p.moveInHull(a.id, 5, 2, 0)).toEqual({ ok: true });
    expect(p.hold.find((h) => h.id === a.id)).toMatchObject({ x: 5, y: 2 });
    expect(p.moveInHull('nope', 0, 0, 0)).toMatchObject({ ok: false });
    // turning a long fish in place
    const eel = p.recordCatch(catchOf('eel', 2.5)); // 3 cells in a row
    const it = p.hold.find((h) => h.id === eel.id)!;
    expect(p.moveInHull(eel.id, it.x, it.y, 1)).toBeTruthy();
  });

  it('selling one fish pays its value and frees its cells (also the one on deck)', () => {
    const p = new Progress(store());
    const a = p.recordCatch(catchOf('carp', 5));
    const used = p.usedCells;
    const got = p.sellItem(a.id);
    expect(got).toBe(a.value);
    expect(p.coins).toBe(a.value);
    expect(p.usedCells).toBe(used - a.cells.length);
    expect(p.sellItem(a.id)).toBe(0);
  });

  it('auto-pack tidies a scattered hull to make room for the fish on deck', () => {
    const p = new Progress(store());
    // fill the hull with 1-cell fish, then scatter them so a 2-cell fish has no gap anywhere
    const smalls = Array.from({ length: p.holdCapacity - 1 }, () => p.recordCatch(catchOf('sardine', 0.1)));
    expect(smalls.every((s) => s.kept)).toBe(true);
    const gap = Array.from({ length: p.holdCols * p.holdRows }, (_, i) => `${i % p.holdCols},${Math.floor(i / p.holdCols)}`).find((k) => !p.hold.some((h) => h.x === +k.split(',')[0] && h.y === +k.split(',')[1]))!;
    expect(gap).toBeTruthy();
    const dom = p.recordCatch(catchOf('perch', 1)); // 2 cells: only 1 free, so it is on deck
    expect(dom.kept).toBe(false);
    expect(p.repackHull()).toBe(false); // 17 + 2 = 19 cells will not fit in 18: nothing changes
    expect(p.pending?.id).toBe(dom.id);
    p.sellItem(p.hold[0].id);
    p.sellItem(p.hold[0].id); // two cells free in total now
    expect(p.repackHull()).toBe(true);
    expect(p.pending).toBeNull();
    expect(p.hold.some((h) => h.id === dom.id)).toBe(true);
    expect(p.usedCells).toBeLessThanOrEqual(p.holdCapacity);
  });

  it('a bigger hull gives more room without moving anyone, and placements persist', () => {
    const st = store();
    const a = new Progress(st);
    for (let i = 0; i < 4; i++) a.recordCatch(catchOf('carp', 5));
    const placed = a.hold.map((h) => `${h.id}:${h.x},${h.y},${h.rot}`).sort();
    a.grant(HOLDS[1].cost);
    expect(a.buyNextHold()).toBe(true);
    expect(a.holdCols).toBe(HOLDS[1].cols);
    expect(a.hold.map((h) => `${h.id}:${h.x},${h.y},${h.rot}`).sort()).toEqual(placed);
    const b = new Progress(st);
    expect(b.hold.map((h) => `${h.id}:${h.x},${h.y},${h.rot}`).sort()).toEqual(placed);
    expect(b.legacySold).toBeNull();
  });

  it('a fish coming back from the aquarium needs room in the hull', () => {
    const p = new Progress(store());
    const f = p.recordCatch(catchOf('perch', 1));
    p.keepInTank(f.id);
    for (let i = 0; i < p.holdCapacity; i++) p.recordCatch(catchOf('sardine', 0.1));
    expect(p.returnToHold(f.id)).toMatchObject({ ok: false });
    p.sellItem(p.hold[0].id);
    p.sellItem(p.hold[0].id);
    expect(p.returnToHold(f.id)).toEqual({ ok: true });
    expect(p.hold.some((h) => h.id === f.id)).toBe(true);
  });
});
