import {
  type Action,
  corners,
  flipEdges,
  home,
  recipe,
  rotations,
  route,
  top,
} from "./guide-actions";
import {
  applyPieces,
  corners as cornerNames,
  edges,
  type Pieces,
} from "./pieces";
import type { Face } from "./stickers";

interface LessonBuilder {
  state(): Pieces;
  stickers(): string;
  stage(title: string, method: string, check: string): void;
  apply(actions: Action[], hint: string, colors?: Face[]): void;
  color(face: string): string;
  pieceColors(slot: string): Face[];
}

const sune = "R U R' U R U2 R'";
const orientCorners = [sune, "R U2 R' U' R U' R'"].flatMap(rotations);
const tPerm = "R U R' U' R' F R2 U' R' U' R U R' F'";
const yPerm = "F R U' R' U' R U R' F' R U R' U' R' F R F'";
const permuteTop = [
  ...top,
  ...[tPerm, "R U' R U R U R U' R' U' R2"].flatMap(rotations),
];
const pocketTurns = [
  ...top,
  ...["R", "R2", "R'", "F", "F2", "F'"].map((m) => recipe(m)),
];

function orientTopCorners(g: LessonBuilder) {
  for (const action of route(g.state(), orientCorners, (p) =>
    p.co.slice(0, 4).join(""),
  )) {
    const count = g
      .state()
      .co.slice(0, 4)
      .filter((o) => o === 0).length;
    g.apply(
      [action],
      `Count the ${g.color("U")} corner stickers facing up. There ${count === 1 ? "is one" : `are ${count}`}. Follow the pattern and check the top again.`,
    );
  }
}

function teachCfop(g: LessonBuilder) {
  g.stage(
    "Pair the corners and edges",
    "Find a bottom corner and the edge with its two side colors. Bring them together and insert them into the slot between the matching centers.",
    "The bottom two rows match the center on every side.",
  );
  // Slots 4..7 are the bottom corners; edges 8..11 belong directly above them.
  for (let pair = 0; pair < 4; pair++) {
    const corner = 4 + pair,
      edge = 8 + pair;
    const safe = [...top, ...corners].filter(({ effect }) => {
      for (let i = 0; i < pair; i++) {
        const c = 4 + i,
          e = 8 + i;
        if (
          effect.cp[c] !== c ||
          effect.co[c] ||
          effect.ep[e] !== e ||
          effect.eo[e]
        )
          return false;
      }
      return true;
    });
    const path = route(g.state(), safe, (p) => {
      const c = p.cp.indexOf(corner),
        e = p.ep.indexOf(edge);
      return [c, p.co[c], e, p.eo[e]].join(",");
    });
    const colors = Array.from(edges[edge], g.color).join(" and ");
    g.apply(
      path,
      `Track the marked corner and the edge with ${colors} stickers. They share the slot between those two centers. Watch where they meet before the slot closes.`,
      g.pieceColors(cornerNames[corner]),
    );
  }
  g.stage(
    "Orient the last layer",
    `Turn the four ${g.color("U")} edges upward to make a cross. Then turn the top corners until the whole top is ${g.color("U")}.`,
    "The top is a solid color and both lower rows still match on each side.",
  );
  for (const a of route(g.state(), flipEdges, (p) =>
    p.eo.slice(0, 4).join(""),
  )) {
    g.apply(
      [a],
      "Look at the top edges. Follow this six-turn pattern, then check which edges now point upward.",
    );
  }
  orientTopCorners(g);
  g.stage(
    "Permute the last layer",
    "Read the side stickers around the top row. Move the pieces to their matching centers while keeping the top color facing up.",
    "All six faces have one color.",
  );
  for (const a of route(g.state(), permuteTop, (p) =>
    [...p.cp.slice(0, 4), ...p.ep.slice(0, 4)].join(","),
  )) {
    g.apply(
      [a],
      a.moves.length === 1
        ? "Turn the top layer to align its side colors."
        : a.effect.cp.some((c, i) => c !== i)
          ? "Watch two corners and two edges exchange places. Compare their side stickers again after the full pattern."
          : "Track the top edges as three of them cycle to new sides.",
    );
  }
}

const bottom = ["D", "D2", "D'"].map((m) => recipe(m));
const alignments = [[], ...top.map((a) => [a])].flatMap((u) =>
  [[], ...bottom.map((a) => [a])].map((d) => [...u, ...d]),
);
const flipNotation = (s: string) =>
  s.replace(
    /[UDFB]/g,
    (f) => ({ U: "D", D: "U", F: "B", B: "F" })[f as "U" | "D" | "F" | "B"],
  );
const pbl = [
  tPerm,
  yPerm,
  flipNotation(tPerm),
  flipNotation(yPerm),
  "R2 F2 R2",
  "R2 U' B2 U2 R2 U' R2",
  "R U' R F2 R' U R'",
  "R' D R' F2 R D' R",
].map((s) => recipe(s));

// Index all 24 x 24 permutations of the two oriented layers. Undo each
// candidate from home to find its input. Prefer a single case plus alignment.
function buildPblTable() {
  const cases = new Map<string, { actions: Action[]; length: number }>();
  for (const before of alignments)
    for (const pattern of [undefined, ...pbl])
      for (const after of alignments) {
        const actions = pattern
          ? [...before, pattern, ...after]
          : [...before, ...after];
        const effect = actions.reduce((p, a) => applyPieces(p, a.effect), home);
        const key = home.cp.map((c) => effect.cp.indexOf(c)).join("");
        const length = actions.reduce((n, a) => n + a.moves.length, 0);
        if (length < (cases.get(key)?.length ?? Infinity))
          cases.set(key, { actions, length });
      }
  if (cases.size !== 24 * 24)
    throw new Error("Incomplete Ortega permutation table.");
  return cases;
}
let pblTable: ReturnType<typeof buildPblTable> | undefined;
function teachOrtega(g: LessonBuilder) {
  g.stage(
    "Make one face",
    `Collect the four ${g.color("D")} stickers on the bottom. The side colors can be in any order at this stage.`,
    `Look underneath. All four stickers are ${g.color("D")}.`,
  );
  const face = route(g.state(), pocketTurns, (p) =>
    p.cp.map((c, i) => (c >= 4 ? p.co[i] : "-")).join(""),
  );
  g.apply(
    face,
    `Watch the ${g.color("D")} stickers move to the underside. Keep the back-left bottom corner as your reference.`,
  );
  g.stage(
    "Orient the opposite face",
    `Keep the first face down. Look for ${g.color("U")} on the four upper corners. Turn those stickers upward while restoring the first face.`,
    "Top and bottom are each a solid color. The side rows can still be mixed.",
  );
  orientTopCorners(g);
  const stickers = g.stickers();
  const barCount = (row: number) =>
    [1, 2, 4, 5].filter((side) => {
      const first = 4 * side + 2 * row;
      return stickers[first] === stickers[first + 1];
    }).length;
  const bars = (n: number) =>
    n === 1
      ? "one matching bar"
      : n === 0
        ? "no matching bars"
        : "four matching bars";
  g.stage(
    "Permute both layers",
    `Two matching side stickers in one row make a bar. At the start of this stage, look for ${bars(barCount(0))} in the top row and ${bars(barCount(1))} in the bottom row. This tells you which swap to use.`,
    "Every side is solid, including the four faces between top and bottom.",
  );
  pblTable ??= buildPblTable();
  const entry = pblTable.get(g.state().cp.join(""));
  if (!entry) throw new Error("Could not match the two oriented layers.");
  for (const a of entry.actions) {
    g.apply(
      [a],
      a.moves.length === 1
        ? `Line up the ${a.moves[0][0] === "U" ? "top" : "bottom"} row with the sides.`
        : "Keep track of matching bars. Complete the swap pattern, then check the side colors on both layers.",
    );
  }
}

export function teachAdvanced(method: "cfop" | "ortega", guide: LessonBuilder) {
  if (method === "cfop") teachCfop(guide);
  else teachOrtega(guide);
}
