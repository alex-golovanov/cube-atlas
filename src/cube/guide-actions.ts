import { applyPieces, decode, type Pieces } from "./pieces";
import { transform } from "./search";
import { type Move, solved } from "./stickers";

export const home = decode(3, solved(3));
const sides = "FRBL";
export function recipe(notation: string, rotation = 0) {
  const moves = notation.split(" ").map((token) => {
    const side = sides.indexOf(token[0]);
    const face = side < 0 ? token[0] : sides[(side + rotation) % 4];
    return (face + token.slice(1)) as Move;
  });
  const effect = moves.reduce((p, m) => applyPieces(p, transform(m)), home);
  return { moves, effect };
}
export type Action = ReturnType<typeof recipe>;
export const rotations = (pattern: string) =>
  [0, 1, 2, 3].map((i) => recipe(pattern, i));
export const top = ["U", "U'", "U2"].map((m) => recipe(m));
export const lift = ["F", "F'", "F2", "F U F'", "F' U F", "F2 U F2"].flatMap(
  rotations,
);
export const corners = ["R U R'", "R U' R'", "F' U F", "F' U' F"].flatMap(
  rotations,
);
export const middle = ["U R U' R' U' F' U F", "U' L' U L U F U' F'"].flatMap(
  rotations,
);
export const flipEdges = rotations("F R U R' U' F'");
export const cycleEdges = rotations("R U R' U R U2 R'");
export const cycleCorners = rotations("U R U' L' U R' U' L");
export const twistPair = recipe("R' D' R D R' D' R D");

// Each search observes only the piece or top-layer pattern being taught.
// Every action offered for a placed piece must restore the earlier slots.
export function route(
  start: Pieces,
  actions: Action[],
  key: (p: Pieces) => string,
) {
  const goal = key(home);
  if (key(start) === goal) return [];
  const queue = [{ state: start, path: [] as Action[] }];
  const seen = new Set([key(start)]);
  for (const { state, path } of queue) {
    for (const action of actions) {
      const next = applyPieces(state, action.effect);
      const k = key(next);
      if (k === goal) return [...path, action];
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push({ state: next, path: [...path, action] });
    }
  }
  throw new Error("Could not find a teaching sequence for this stage.");
}
