import { teach } from "./cube/guide";
import { solve } from "./cube/solve";
import type { Size } from "./cube/stickers";

self.onmessage = ({
  data,
}: MessageEvent<{ size: Size; stickers: string; guide?: boolean }>) => {
  try {
    self.postMessage(
      data.guide
        ? { lessons: teach(data.size, data.stickers) }
        : { moves: solve(data.size, data.stickers) },
    );
  } catch (error) {
    self.postMessage({
      error:
        error instanceof Error ? error.message : "The solver could not finish.",
    });
  }
};
