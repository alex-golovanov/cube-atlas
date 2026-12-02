import { solve } from "./cube/solve";
import type { Size } from "./cube/stickers";

self.onmessage = ({ data }: MessageEvent<{ size: Size; stickers: string }>) => {
  try {
    self.postMessage({ moves: solve(data.size, data.stickers) });
  } catch (error) {
    self.postMessage({
      error:
        error instanceof Error ? error.message : "The solver could not finish.",
    });
  }
};
