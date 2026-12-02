/** Facelets are row-major as seen looking straight at each face of the unfolded net. */
export type Size = 2 | 3;
export const faces = ["U", "R", "F", "D", "L", "B"] as const;
export type Face = (typeof faces)[number];
export type Move = Face | `${Face}2` | `${Face}'`;
export type Vector = [number, number, number];
export interface Sticker {
  position: Vector;
  normal: Vector;
}
export const normals: Record<Face, Vector> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};
const right: Record<Face, Vector> = {
  U: [1, 0, 0],
  R: [0, 0, -1],
  F: [1, 0, 0],
  D: [1, 0, 0],
  L: [0, 0, 1],
  B: [-1, 0, 0],
};
const down: Record<Face, Vector> = {
  U: [0, 0, 1],
  R: [0, -1, 0],
  F: [0, -1, 0],
  D: [0, 0, -1],
  L: [0, -1, 0],
  B: [0, -1, 0],
};

export const moves = faces.flatMap((f): Move[] => [f, `${f}2`, `${f}'`]);
export function solved(size: Size): string {
  return faces.map((f) => f.repeat(size * size)).join("");
}
export function inverse(move: Move): Move {
  const face = move[0] as Face;
  if (move.endsWith("2")) return move;
  return move.endsWith("'") ? face : `${face}'`;
}

export function layout(size: Size): Sticker[] {
  return faces.flatMap((f) =>
    Array.from({ length: size * size }, (_, i) => {
      const x = 2 * (i % size) - size + 1;
      const y = 2 * Math.floor(i / size) - size + 1;
      const normal = normals[f];
      const position = normal.map(
        (n, k) => (size - 1) * n + x * right[f][k] + y * down[f][k],
      ) as Vector;
      return { position, normal };
    }),
  );
}

export function dot(a: Vector, b: Vector): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function clockwise(v: Vector, axis: Vector): Vector {
  // Rodrigues rotation by -pi/2 about the outward face normal.
  const along = dot(v, axis);
  return [
    along * axis[0] + v[1] * axis[2] - v[2] * axis[1],
    along * axis[1] + v[2] * axis[0] - v[0] * axis[2],
    along * axis[2] + v[0] * axis[1] - v[1] * axis[0],
  ];
}
function permutations(size: Size): Map<Move, number[]> {
  const stickers = layout(size);
  const target = new Map(
    stickers.map(({ position, normal }, i) => [`${position}/${normal}`, i]),
  );
  const result = new Map<Move, number[]>();
  for (const f of faces) {
    const axis = normals[f];
    const quarter = stickers.map(({ position, normal }, i) => {
      if (dot(position, axis) !== size - 1) return i;
      const destination = target.get(
        `${clockwise(position, axis)}/${clockwise(normal, axis)}`,
      );
      if (destination === undefined)
        throw new Error("Rotated sticker is outside the cube.");
      return destination;
    });
    const half = quarter.map((i) => quarter[i]);
    result.set(f, quarter);
    result.set(`${f}2`, half);
    result.set(
      `${f}'`,
      half.map((i) => quarter[i]),
    );
  }
  return result;
}
const turns = { 2: permutations(2), 3: permutations(3) };

export function turn(size: Size, state: string, move: Move): string {
  const output: string[] = [];
  const destinations = turns[size].get(move);
  if (!destinations) throw new Error(`Unknown cube turn ${move}.`);
  for (let i = 0; i < state.length; i++) output[destinations[i]] = state[i];
  return output.join("");
}
export function replay(
  size: Size,
  state: string,
  sequence: readonly Move[],
): string {
  return sequence.reduce((current, move) => turn(size, current, move), state);
}
export function uniform(size: Size, state: string): boolean {
  const area = size * size;
  return (
    state.length === area * 6 &&
    faces.every((_, i) => {
      const start = i * area;
      return state.slice(start, start + area) === state[start].repeat(area);
    })
  );
}
