import type { Size } from "./stickers";

export type GuideMethod = "beginner" | "cfop" | "ortega";

export function alternative(size: Size) {
  return size === 3 ? "cfop" : "ortega";
}
export function validMethod(
  size: Size,
  value: string | null,
): value is GuideMethod {
  return value === "beginner" || value === alternative(size);
}
export const methods = {
  beginner: { name: "Beginner", summary: "Build one layer at a time." },
  cfop: {
    name: "CFOP",
    summary: "Pair corners with edges, then finish the last layer.",
  },
  ortega: {
    name: "Ortega",
    summary: "Make two opposite faces, then line up both layers.",
  },
} as const;
