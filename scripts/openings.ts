import { solve } from "../src/cube/solve";
import type { Size } from "../src/cube/stickers";

export function openingCubes() {
  // These two examples never change. Verify them once with the same solver as the worker.
  const examples = {
    2: "DUFRDRRBLFBUDFDLLULRBFUB",
    3: "DDUDUUFFRDLRRRBRRBLLFBFUBFUDUFDDFDDLLRULLRLLRBFFUBBUBB",
  };

  function opening(size: Size) {
    const stickers = examples[size];
    return { stickers, moves: solve(size, stickers) };
  }
  return { 2: opening(2), 3: opening(3) };
}
