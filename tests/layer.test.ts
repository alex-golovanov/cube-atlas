import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { layout, moves, turn } from "../src/cube/stickers";
import { layerTurn, turnProgress } from "../src/ui/layer";

test("turn easing settles at the exact face angle without reversing or overshooting", () => {
  expect(turnProgress(0)).toBe(0);
  expect(turnProgress(1)).toBe(1);
  expect(turnProgress(0.5)).toBeGreaterThan(0.5);
  let previous = 0;
  for (let frame = 1; frame <= 100; frame++) {
    const progress = turnProgress(frame / 100);
    expect(progress).toBeGreaterThanOrEqual(previous);
    expect(progress).toBeLessThanOrEqual(1);
    previous = progress;
  }
  expect(1 - turnProgress(0.9)).toBeLessThan(0.01);
});

for (const size of [2, 3] as const) {
  test(`all 18 animated ${size}×${size} turns land every sticker at its verified destination`, () => {
    const cells = layout(size);
    const identities = cells
      .map((_, i) => String.fromCharCode(65 + i))
      .join("");
    const addresses = cells.map(
      ({ position, normal }) => `${position}/${normal}`,
    );
    const width = 120 / size;
    for (const move of moves) {
      const rotation = layerTurn(move, size, width);
      const result = Array<string>(cells.length);
      cells.forEach((cell, i) => {
        const center = new Vector3(...cell.position).multiplyScalar(width / 2);
        const normal = new Vector3(...cell.normal);
        if (rotation.includes(center)) {
          center.applyAxisAngle(rotation.axis, rotation.angle);
          normal.applyAxisAngle(rotation.axis, rotation.angle);
        }
        const grid = center.multiplyScalar(2 / width).round();
        const address = `${grid.toArray()}/${normal.round().toArray()}`;
        result[addresses.indexOf(address)] = identities[i];
      });
      expect(result.join("")).toBe(turn(size, identities, move));
    }
  });
}
