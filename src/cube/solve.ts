import { applyPieces, decode } from "./pieces";
import {
  makeFirstPhase,
  makePocketSearch,
  makeSecondPhase,
  transform,
} from "./search";
import { type Face, type Move, replay, type Size, uniform } from "./stickers";

let pocket: ReturnType<typeof makePocketSearch> | undefined;
let phase1: ReturnType<typeof makeFirstPhase> | undefined;
let phase2: ReturnType<typeof makeSecondPhase> | undefined;

function combine(sequence: Move[]): Move[] {
  const result: Move[] = [];
  const power = (move: Move) =>
    move.endsWith("'") ? 3 : move.endsWith("2") ? 2 : 1;
  for (const move of sequence) {
    const last = result.at(-1);
    if (!last || last[0] !== move[0]) {
      result.push(move);
      continue;
    }
    result.pop();
    const turns = (power(move) + power(last)) % 4;
    const face = move[0] as Face;
    if (turns)
      result.push(turns === 1 ? face : turns === 2 ? `${face}2` : `${face}'`);
  }
  return result;
}

/** Only the supplied sticker colors and puzzle size cross this API boundary. */
export function solve(size: Size, stickers: string): Move[] {
  const state = decode(size, stickers);
  if (uniform(size, stickers)) return [];
  let sequence: Move[];
  if (size === 2) {
    pocket ??= makePocketSearch();
    sequence = pocket(state);
  } else {
    phase1 ??= makeFirstPhase();
    phase2 ??= makeSecondPhase();
    const first = phase1(state);
    const middle = first.reduce((p, m) => applyPieces(p, transform(m)), state);
    sequence = combine([...first, ...phase2(middle)]);
  }
  if (!uniform(size, replay(size, stickers, sequence))) {
    throw new Error("The solution failed sticker verification.");
  }
  return sequence;
}
