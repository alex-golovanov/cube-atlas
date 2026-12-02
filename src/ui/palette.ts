import type { Face } from "../cube/stickers";

export const palette = {
  U: { name: "White", code: "W", hex: "#eeeae0" },
  R: { name: "Red", code: "R", hex: "#d94c3e" },
  F: { name: "Green", code: "G", hex: "#499a76" },
  D: { name: "Yellow", code: "Y", hex: "#f1c746" },
  L: { name: "Orange", code: "O", hex: "#ee8843" },
  B: { name: "Blue", code: "B", hex: "#5785c3" },
} as const;
export const faceNames: Record<Face, string> = {
  U: "Up",
  R: "Right",
  F: "Front",
  D: "Down",
  L: "Left",
  B: "Back",
};
