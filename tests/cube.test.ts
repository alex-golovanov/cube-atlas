import { describe, expect, test } from "bun:test";
import { decode, InvalidCube } from "../src/cube/pieces";
import { solve } from "../src/cube/solve";
import {
  faces,
  inverse,
  moves,
  replay,
  type Size,
  solved,
  turn,
  uniform,
} from "../src/cube/stickers";

// Independent URFDLB net fixtures, indexed from one within each face.
// Ordered corner/edge stickers cycle with twist/flip.
const cornerCells = [
  "U9 R1 F3",
  "U7 F1 L3",
  "U1 L1 B3",
  "U3 B1 R3",
  "D3 F9 R7",
  "D1 L9 F7",
  "D7 B9 L7",
  "D9 R9 B7",
];
const edgeCells = [
  "U6 R2",
  "U8 F2",
  "U4 L2",
  "U2 B2",
  "D6 R8",
  "D2 F8",
  "D4 L8",
  "D8 B8",
  "F6 R4",
  "F4 L6",
  "B6 L4",
  "B4 R6",
];
function cell(size: Size, address: string) {
  const pos = Number(address[1]);
  return (
    "URFDLB".indexOf(address[0]) * size * size +
    (size === 3 ? pos - 1 : [1, 3, 7, 9].indexOf(pos))
  );
}
function cycle(size: Size, state: string, cells: string[]): string {
  const output = [...state];
  cells.forEach((s, i) => {
    output[cell(size, s)] = state[cell(size, cells[(i + 1) % cells.length])];
  });
  return output.join("");
}
function random(seed: number) {
  let state = seed;
  return (limit: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * limit);
  };
}
function shuffle(n: number, draw: (n: number) => number) {
  const order = Array.from({ length: n }, (_, i) => i);
  let parity = 0;
  for (let i = n - 1; i > 0; i--) {
    const j = draw(i + 1);
    if (i !== j) {
      [order[i], order[j]] = [order[j], order[i]];
      parity ^= 1;
    }
  }
  return { order, parity };
}
// Sample cubies directly; these inputs never have a scramble sequence.
function sample(size: Size, seed: number) {
  const draw = random(seed),
    out = [...solved(size)];
  const corners = shuffle(8, draw),
    edges = shuffle(12, draw);
  if (corners.parity !== edges.parity)
    [edges.order[0], edges.order[1]] = [edges.order[1], edges.order[0]];
  function place(groups: string[], order: number[], base: number) {
    let sum = 0;
    for (const [i, group] of groups.entries()) {
      const orientation =
        i === groups.length - 1 ? (base - (sum % base)) % base : draw(base);
      sum += orientation;
      const source = groups[order[i]].split(" ");
      group.split(" ").forEach((target, k) => {
        out[cell(size, target)] = source[(k + orientation) % base][0];
      });
    }
  }
  place(cornerCells, corners.order, 3);
  if (size === 3) place(edgeCells, edges.order, 2);
  return out.join("");
}

for (const size of [2, 3] as const) {
  describe(`${size}×${size}`, () => {
    const home = solved(size);
    test("follows the physical right-face convention on all six faces", () => {
      const rows =
        size === 3
          ? ["UUF", "RRR", "FFD", "DDB", "LLL", "UBB"]
          : ["UF", "RR", "FD", "DB", "LL", "UB"];
      const fixture = rows.map((row) => row.repeat(size)).join("");
      expect(turn(size, home, "R")).toBe(fixture);
      expect(replay(size, fixture, solve(size, fixture))).toBe(home);
    });
    test("all 18 turns invert and preserve physical reachability", () => {
      const state = sample(size, 63);
      for (const m of moves) {
        const changed = turn(size, state, m);
        expect(turn(size, changed, inverse(m))).toBe(state);
        expect(() => decode(size, changed)).not.toThrow();
      }
      for (const f of faces)
        expect(replay(size, state, [f, f, f, f])).toBe(state);
    });
    test("returns an empty solution for solved input", () => {
      expect(solve(size, home)).toEqual([]);
    });
    test("solves independently sampled permutations and orientations", () => {
      for (let seed = 1; seed <= 32; seed++) {
        const state = sample(size, seed * 3127);
        const solution = solve(size, state);
        expect(solution.length).toBeGreaterThan(0);
        expect(solution.length).toBeLessThanOrEqual(size === 2 ? 11 : 30);
        expect(uniform(size, replay(size, state, solution))).toBe(true);
      }
    }, 30000);
    test("rejects incomplete input, wrong counts, a mirrored corner and a single twist", () => {
      expect(() => solve(size, home.slice(1))).toThrow(InvalidCube);
      expect(() => solve(size, `?${home.slice(1)}`)).toThrow(/six colors/);
      expect(() => solve(size, `F${home.slice(1)}`)).toThrow(/count/);
      expect(() => solve(size, cycle(size, home, ["R1", "F3"]))).toThrow(
        /order/,
      );
      expect(() =>
        solve(size, cycle(size, home, cornerCells[0].split(" "))),
      ).toThrow(/twist/);
    });
  });
}
test("a Pocket Cube permits odd corner parity and whole-cube rotations", () => {
  let odd = solved(2);
  const a = cornerCells[0].split(" "),
    b = cornerCells[1].split(" ");
  for (let i = 0; i < 3; i++) odd = cycle(2, odd, [a[i], b[i]]);
  expect(uniform(2, replay(2, odd, solve(2, odd)))).toBe(true);
  for (const state of [
    replay(2, solved(2), ["R", "L'"]),
    replay(2, solved(2), ["U", "D'"]),
  ]) {
    expect(solve(2, state)).toEqual([]);
  }
});
test("solves a scrambled Pocket Cube in all 24 holding orientations", () => {
  const states = new Set([sample(2, 781)]);
  for (const state of states) {
    states.add(replay(2, state, ["R", "L'"]));
    states.add(replay(2, state, ["U", "D'"]));
  }
  expect(states.size).toBe(24);
  for (const state of states)
    expect(uniform(2, replay(2, state, solve(2, state)))).toBe(true);
});
test("the 3×3 target colors come from the six supplied centers", () => {
  const recolor = (state: string) =>
    Array.from(state, (s) => "BULDRF"["URFDLB".indexOf(s)]).join("");
  const state = recolor(sample(3, 781));
  expect(replay(3, state, solve(3, state))).toBe(recolor(solved(3)));
});
test("rejects a flipped edge, swapped pair, duplicate pieces and duplicate centers on the 3×3", () => {
  const home = solved(3);
  expect(() => solve(3, cycle(3, home, ["U6", "R2"]))).toThrow(/flip/);
  expect(() => solve(3, cycle(3, home, ["R2", "F2"]))).toThrow(/parity/);
  expect(() => solve(3, cycle(3, home, ["R2", "F8"]))).toThrow(/same piece/);
  expect(() => solve(3, cycle(3, home, ["R5", "F2"]))).toThrow(/center/);
});
