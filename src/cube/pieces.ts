import {
  type Face,
  faces,
  layout,
  normals,
  type Size,
  type Vector,
} from "./stickers";

export const corners = ["URF", "UFL", "ULB", "UBR", "DFR", "DLF", "DBL", "DRB"];
export const edges = [
  "UR",
  "UF",
  "UL",
  "UB",
  "DR",
  "DF",
  "DL",
  "DB",
  "FR",
  "FL",
  "BL",
  "BR",
];
export interface Pieces {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];
}
function slots(size: Size, names: string[]): number[][] {
  const stickers = layout(size);
  return names.map((name) => {
    const sides = Array.from(name, (f) => normals[f as Face]);
    const position: Vector = [0, 0, 0];
    for (const side of sides)
      for (let k = 0; k < 3; k++) position[k] += side[k] * (size - 1);
    return sides.map((n) =>
      stickers.findIndex(
        ({ position: p, normal }) =>
          normal === n && p.every((v, k) => v === position[k]),
      ),
    );
  });
}
const cornerSlots = { 2: slots(2, corners), 3: slots(3, corners) };
const edgeSlots = slots(3, edges);

export class InvalidCube extends Error {}

function decodeGroups(colors: string, groups: number[][], names: string[]) {
  const permutation: number[] = [];
  const orientation: number[] = [];
  for (const [slot, indices] of groups.entries()) {
    const entry = indices.map((i) => colors[i]).join("");
    const piece = names.findIndex((name) => (name + name).includes(entry));
    if (piece < 0)
      throw new InvalidCube(
        `Check the stickers at ${names[slot]}. Those colors or their order cannot form that piece.`,
      );
    if (permutation.includes(piece))
      throw new InvalidCube(
        `Two positions contain the same piece. Check ${names[permutation.indexOf(piece)]} and ${names[slot]}.`,
      );
    permutation.push(piece);
    orientation.push(entry.indexOf(names[piece][0]));
  }
  return { permutation, orientation };
}
function parity(values: number[]) {
  let inversions = 0;
  for (let i = 0; i < values.length; i++)
    for (let j = i + 1; j < values.length; j++) {
      if (values[i] > values[j]) inversions++;
    }
  return inversions % 2;
}
// Opposites are U/D, R/L and F/B in the standard six-color Pocket Cube palette.
const opposite: Record<Face, Face> = {
  U: "D",
  R: "L",
  F: "B",
  D: "U",
  L: "R",
  B: "F",
};

export function colorFrame(size: Size, stickers: string): Face[] {
  let frame: Face[];
  if (size === 3) {
    frame = faces.map((_, i) => stickers[9 * i + 4] as Face);
    if (new Set(frame).size !== 6)
      throw new InvalidCube(
        "Each center must have a different color. Check the center stickers.",
      );
  } else {
    // The D/B/L corner stays in place under all nine pocket-search moves.
    const [d, b, l] = cornerSlots[2][6].map((i) => stickers[i] as Face);
    frame = [opposite[d], opposite[l], opposite[b], d, l, b];
    if (new Set(frame).size !== 6)
      throw new InvalidCube(
        "Check the down-back-left corner. It must contain three adjacent colors.",
      );
  }
  return frame;
}

export function decode(size: Size, stickers: string): Pieces {
  const area = size * size;
  if (stickers.length !== 6 * area)
    throw new InvalidCube(
      `Enter all ${6 * area} stickers in U R F D L B order.`,
    );
  if (/[^URFDLB]/.test(stickers))
    throw new InvalidCube("Choose one of the six colors for every sticker.");
  const counts = faces.map((f) => [...stickers].filter((s) => s === f).length);
  if (counts.some((n) => n !== area))
    throw new InvalidCube(
      `Each color needs ${area} stickers. Check your color counts.`,
    );

  const frame = colorFrame(size, stickers);
  const normalized = Array.from(
    stickers,
    (s) => faces[frame.indexOf(s as Face)],
  ).join("");
  const { permutation: cp, orientation: co } = decodeGroups(
    normalized,
    cornerSlots[size],
    corners,
  );
  if (co.reduce((a, b) => a + b, 0) % 3)
    throw new InvalidCube(
      "Corner twists do not balance. Check the orientation of your corner stickers.",
    );
  if (size === 2) return { cp, co, ep: [], eo: [] };
  const { permutation: ep, orientation: eo } = decodeGroups(
    normalized,
    edgeSlots,
    edges,
  );
  if (eo.reduce((a, b) => a + b, 0) % 2)
    throw new InvalidCube(
      "Edge flips do not balance. Check the orientation of your edge stickers.",
    );
  if (parity(cp) !== parity(ep))
    throw new InvalidCube(
      "Corner and edge parity disagree. Check for two exchanged pieces.",
    );
  return { cp, co, ep, eo };
}
export function applyPieces(s: Pieces, m: Pieces): Pieces {
  return {
    cp: m.cp.map((p) => s.cp[p]),
    co: m.cp.map((p, i) => (s.co[p] + m.co[i]) % 3),
    ep: m.ep.map((p) => s.ep[p]),
    eo: m.ep.map((p, i) => (s.eo[p] + m.eo[i]) % 2),
  };
}
