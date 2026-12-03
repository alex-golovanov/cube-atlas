import { expect, test } from "bun:test";
import { teach } from "../src/cube/guide";
import { colorFrame, decode } from "../src/cube/pieces";
import {
  moves,
  replay,
  type Size,
  solved,
  uniform,
} from "../src/cube/stickers";

for (const size of [2, 3] as const) {
  test(`every ${size}×${size} teaching checkpoint holds on mixed and single-turn scrambles`, () => {
    let seed = 1987;
    const cases = moves.map((m) => replay(size, solved(size), [m]));
    for (let i = 0; i < 80; i++) {
      const turns = Array.from({ length: 24 }, () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return moves[Math.floor((seed / 2 ** 32) * moves.length)];
      });
      cases.push(replay(size, solved(size), turns));
    }
    for (const input of cases) {
      const lessons = teach(size, input);
      const frame = colorFrame(size, input);
      let board = input;
      for (const [i, lesson] of lessons.entries()) {
        expect(lesson.start).toBe(board);
        if (lesson.moves.length) {
          expect(lesson.hints[0].from).toBe(0);
          expect(lesson.hints.at(-1)?.from).toBeLessThan(lesson.moves.length);
        }
        board = replay(size, board, lesson.moves);
        // Inspect independently indexed stickers in the actual six-face net.
        const area = size * size;
        const face = (n: number) => board.slice(n * area, (n + 1) * area);
        if (size === 3) {
          for (const j of [1, 3, 5, 7]) expect(face(3)[j]).toBe(frame[3]);
          for (const f of [1, 2, 4, 5]) expect(face(f)[7]).toBe(frame[f]);
        }
        if (size === 2 || i >= 1) {
          expect(face(3)).toBe(frame[3].repeat(area));
          for (const f of [1, 2, 4, 5])
            expect(face(f).slice(-size)).toBe(frame[f].repeat(size));
        }
        if (size === 3 && i >= 2)
          for (const f of [1, 2, 4, 5])
            expect(face(f).slice(3)).toBe(frame[f].repeat(6));
        if (size === 3 && i >= 3)
          for (const j of [1, 3, 5, 7]) expect(face(0)[j]).toBe(frame[0]);
        if (size === 3 && i >= 4)
          for (const f of [1, 2, 4, 5]) expect(face(f)[1]).toBe(frame[f]);
        if (i >= lessons.length - 2)
          expect(decode(size, board).cp).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      }
      expect(uniform(size, board)).toBe(true);
    }
  });
  test(`solved and invalid ${size}×${size} teaching inputs`, () => {
    expect(teach(size, solved(size))).toEqual([]);
    expect(() => teach(size, solved(size).slice(1))).toThrow();
  });
}

test("lesson hints use the physical cube's supplied center colors", () => {
  const size: Size = 3;
  const input = replay(size, solved(size), ["F", "U", "R"]).replace(
    /[URFDLB]/g,
    (s) => "DLBURF"["URFDLB".indexOf(s)],
  );
  expect(teach(size, input)[0].method).toContain("white");
});

for (const size of [2, 3] as const) {
  const method = size === 2 ? "ortega" : "cfop";
  test(`${method} checkpoints hold for both simple and mixed sticker states`, () => {
    let seed = 798263;
    const cases = moves.map((m) => replay(size, solved(size), [m]));
    for (let i = 0; i < 96; i++) {
      cases.push(
        replay(
          size,
          solved(size),
          Array.from({ length: 24 }, () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return moves[seed % moves.length];
          }),
        ),
      );
    }
    for (const input of cases) {
      const plan = teach(size, input, method);
      if (uniform(size, input)) {
        expect(plan).toEqual([]);
        continue;
      }
      expect(plan.length).toBe(size === 2 ? 3 : 4);
      const frame = colorFrame(size, input);
      let board = input;
      for (const [i, lesson] of plan.entries()) {
        expect(lesson.start).toBe(board);
        if (lesson.moves.length) expect(lesson.hints[0].from).toBe(0);
        board = replay(size, board, lesson.moves);
        const area = size * size;
        const face = (f: number) => board.slice(f * area, (f + 1) * area);
        if (size === 2 || i >= 1) expect(face(3)).toBe(frame[3].repeat(area));
        else for (const j of [1, 3, 5, 7]) expect(face(3)[j]).toBe(frame[3]);
        if (size === 3)
          for (const f of [1, 2, 4, 5]) {
            expect(face(f)[7]).toBe(frame[f]);
            if (i >= 1) expect(face(f).slice(3)).toBe(frame[f].repeat(6));
          }
        if (i >= plan.length - 2) expect(face(0)).toBe(frame[0].repeat(area));
      }
      expect(uniform(size, board)).toBe(true);
    }
    expect(teach(size, solved(size), method)).toEqual([]);
    expect(() => teach(size, "", method)).toThrow();
    expect(() =>
      teach(size, solved(size), size === 2 ? "cfop" : "ortega"),
    ).toThrow();
  });
}
