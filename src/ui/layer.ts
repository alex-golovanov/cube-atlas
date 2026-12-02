import { Vector3 } from "three";
import { type Face, type Move, normals, type Size } from "../cube/stickers";

/** Peaks in speed one third into the turn, then gently settles onto the grid. */
export function turnProgress(t: number) {
  return 1 - (1 - t) ** 3 * (1 + 3 * t);
}

export function layerTurn(move: Move, size: Size, cubieWidth: number) {
  const axis = new Vector3(...normals[move[0] as Face]);
  const angle =
    ((move.endsWith("2") ? -2 : move.endsWith("'") ? 1 : -1) * Math.PI) / 2;
  const edge = ((size - 1) * cubieWidth) / 2;
  return {
    axis,
    angle,
    includes: (center: Vector3) => Math.abs(center.dot(axis) - edge) < 0.001,
  };
}
