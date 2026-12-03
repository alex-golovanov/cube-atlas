import { faceNames, palette } from "../ui/palette";
import {
  applyPieces,
  colorFrame,
  corners as cornerSlots,
  decode,
  edges as edgeSlots,
  type Pieces,
} from "./pieces";
import { transform } from "./search";
import {
  type Face,
  type Move,
  replay,
  type Size,
  solved,
  uniform,
} from "./stickers";

export interface Lesson {
  title: string;
  method: string;
  check: string;
  start: string;
  moves: Move[];
  hints: { from: number; text: string; colors?: Face[] }[];
}

const home = decode(3, solved(3));
const sides = "FRBL";
function recipe(notation: string, rotation = 0) {
  const moves = notation.split(" ").map((token) => {
    const side = sides.indexOf(token[0]);
    const face = side < 0 ? token[0] : sides[(side + rotation) % 4];
    return (face + token.slice(1)) as Move;
  });
  const effect = moves.reduce((p, m) => applyPieces(p, transform(m)), home);
  return { moves, effect };
}
type Action = ReturnType<typeof recipe>;
const rotations = (pattern: string) =>
  [0, 1, 2, 3].map((i) => recipe(pattern, i));
const top = ["U", "U'", "U2"].map((m) => recipe(m));
const lift = ["F", "F'", "F2", "F U F'", "F' U F", "F2 U F2"].flatMap(
  rotations,
);
const corners = ["R U R'", "R U' R'", "F' U F", "F' U' F"].flatMap(rotations);
const middle = ["U R U' R' U' F' U F", "U' L' U L U F U' F'"].flatMap(
  rotations,
);
const flipEdges = rotations("F R U R' U' F'");
const cycleEdges = rotations("R U R' U R U2 R'");
const cycleCorners = rotations("U R U' L' U R' U' L");
const twistPair = recipe("R' D' R D R' D' R D");

// Each search observes only the piece or top-layer pattern being taught.
// Every action offered for a placed piece must restore the earlier slots.
function route(start: Pieces, actions: Action[], key: (p: Pieces) => string) {
  const goal = key(home);
  const queue = [{ state: start, path: [] as Action[] }];
  const seen = new Set([key(start)]);
  for (const { state, path } of queue) {
    if (key(state) === goal) return path;
    for (const action of actions) {
      const next = applyPieces(state, action.effect);
      const k = key(next);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push({ state: next, path: [...path, action] });
    }
  }
  throw new Error("Could not find a teaching sequence for this stage.");
}

export function teach(size: Size, stickers: string): Lesson[] {
  const decoded = decode(size, stickers);
  if (uniform(size, stickers)) return [];
  // A 2×2 has the same corner turns. Virtual edges let it share the action tables.
  let state: Pieces =
    size === 2 ? { ...decoded, ep: home.ep, eo: home.eo } : decoded;
  let board = stickers;
  const lessons: Lesson[] = [];
  let lesson: Lesson;
  const goal = colorFrame(size, stickers);
  const color = (face: string) =>
    palette[goal["URFDLB".indexOf(face)]].name.toLowerCase();
  const pieceColors = (slot: string) =>
    Array.from(slot, (f) => goal["URFDLB".indexOf(f)]);
  const location = (slot: string) =>
    Array.from(slot, (f) =>
      f === "D"
        ? "bottom"
        : f === "U"
          ? "top"
          : faceNames[f as Face].toLowerCase(),
    ).join("–");
  function stage(title: string, method: string, check: string) {
    lesson = { title, method, check, start: board, moves: [], hints: [] };
    lessons.push(lesson);
  }
  function apply(actions: Action[], hint: string, colors?: Face[]) {
    if (!actions.length) return;
    lesson.hints.push({ from: lesson.moves.length, text: hint, colors });
    for (const action of actions) {
      state = applyPieces(state, action.effect);
      board = replay(size, board, action.moves);
      lesson.moves.push(...action.moves);
    }
  }
  function place(kind: "edge" | "corner", ids: number[], actions: Action[]) {
    const [perm, orient] =
      kind === "edge" ? (["ep", "eo"] as const) : (["cp", "co"] as const);
    const names = kind === "edge" ? edgeSlots : cornerSlots;
    const fixed: number[] = [];
    for (const id of ids) {
      const safe = actions.filter((a) =>
        fixed.every(
          (i) => a.effect[perm][i] === i && a.effect[orient][i] === 0,
        ),
      );
      const path = route(state, safe, (p) => {
        const at = p[perm].indexOf(id);
        return `${at}/${p[orient][at]}`;
      });
      const colors = Array.from(names[id], color).join(" / ");
      apply(
        path,
        `Follow the ring on the ${colors} ${kind}. Bring it into the ${location(names[id])} slot with its ${color(names[id][0])} sticker facing ${faceNames[names[id][0] as Face].toLowerCase()}.`,
        pieceColors(names[id]),
      );
      fixed.push(id);
    }
  }

  if (size === 3) {
    stage(
      "Build the bottom cross",
      `An edge has two stickers. Find the four edges containing ${color("D")}. Match each edge’s other sticker to its side center, then bring the edge down.`,
      "A cross surrounds the bottom center. Its four side stickers match their centers.",
    );
    place("edge", [5, 4, 7, 6], [...top, ...lift]);
  }
  stage(
    size === 2 ? "Build the bottom layer" : "Finish the first layer",
    size === 2
      ? `Each piece is a corner with three stickers. Build around the corner at the back left of the bottom layer. Its ${color("D")} sticker tells you which color to gather on the bottom.`
      : `Find a corner containing ${color("D")}. Bring it above its matching side colors. Open the slot, turn the top, then close the slot to restore the cross.`,
    "The bottom face is one color. On each side, all the stickers in the bottom row match one another.",
  );
  place("corner", [6, 4, 5, 7], [...top, ...corners]);
  if (size === 3) {
    stage(
      "Fill the middle edges",
      `Look on top for an edge without ${color("U")}. Match its side sticker to a center. Turn the top away from its destination, then insert it from the left or right. Use the same insertion to lift a trapped edge out.`,
      "The lower two rows of every side match their center.",
    );
    place("edge", [8, 9, 10, 11], [...top, ...middle]);
    stage(
      "Make the top cross",
      `Look only at the four top edges. From a dot, an elbow or a line, the six-turn pattern flips a pair while restoring both lower layers.`,
      `All four top edges show ${color("U")} on top. Their side stickers may still need to move.`,
    );
    const orientation = (p: Pieces) => p.eo.slice(0, 4).join("");
    for (const a of route(state, flipEdges, orientation)) {
      const up = edgeSlots.slice(0, 4).filter((_, i) => state.eo[i] === 0);
      const directions = up
        .map((slot) => faceNames[slot[1] as Face].toLowerCase())
        .join(" and ");
      const pattern = up.length
        ? `The ${color("U")} edges point toward ${directions}.`
        : "Only the center shows the top color among the five cross stickers.";
      apply(
        [a],
        `${pattern} Start on the ${faceNames[a.moves[0][0] as Face].toLowerCase()} face, finish the six turns, then count the top edges again.`,
      );
    }
    stage(
      "Match the top edges",
      "Compare each top edge with the center below it. Use a top turn to line up the side colors. The longer pattern cycles three edges while keeping the cross face up.",
      "Each side of the cross matches its center.",
    );
    for (const a of route(state, [...top, ...cycleEdges], (p) =>
      p.ep.slice(0, 4).join(","),
    )) {
      apply(
        [a],
        a.moves.length === 1
          ? "Turn the top to line up the side colors."
          : "Track one top edge as three edges trade places.",
      );
    }
  }
  stage(
    "Place the top corners",
    "Read all three colors of each top corner. A corner belongs between the sides with those colors, even when its top sticker faces sideways. The eight-turn pattern cycles three corners.",
    "All four top corners are in their matching slots. Check their colors around each corner.",
  );
  for (const a of route(
    state,
    size === 2 ? [...top, ...cycleCorners] : cycleCorners,
    (p) => p.cp.slice(0, 4).join(","),
  )) {
    if (a.moves.length === 1) {
      apply([a], "Line up the top layer with the bottom layer.");
    } else {
      const fixed = a.effect.cp.findIndex((p, i) => p === i);
      apply(
        [a],
        `Watch the marked ${location(cornerSlots[fixed])} corner. It returns to its slot while the other three change places.`,
        pieceColors(cornerSlots[state.cp[fixed]]),
      );
    }
  }
  stage(
    "Turn the last corners",
    `Keep the same front face. At up–right–front, repeat R′ D′ R D in pairs until ${color("U")} faces up. Move only the top to bring the next corner over. The lower layer comes back when all corners are finished.`,
    "Every face is a solid color. The last top turn lines up the sides.",
  );
  if (state.co.slice(0, 4).some(Boolean)) {
    for (let i = 0; i < 4; i++) {
      if (state.co[0]) {
        const times = applyPieces(state, twistPair.effect).co[0] === 0 ? 1 : 2;
        apply(
          Array<Action>(times).fill(twistPair),
          `Work on the up–right–front corner. Do all four turns of R′ D′ R D ${times * 2} times to bring ${color("U")} to the top.`,
          pieceColors(cornerSlots[state.cp[0]]),
        );
      }
      apply(
        [top[0]],
        i === 3
          ? "Line up the finished top with the sides."
          : "Move just the top layer to bring the next corner to the working position.",
      );
    }
  }
  if (!uniform(size, board))
    throw new Error("The teaching sequence failed sticker verification.");
  return lessons;
}
