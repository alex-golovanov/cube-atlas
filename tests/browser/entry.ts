import { strict as assert } from "node:assert";
import { demo, launchBrowser, onlyDemoOrigin } from "./local";

const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  await page.route("**/*", onlyDemoOrigin);
  const errors: string[] = [];
  page.on("pageerror", (e: Error) => errors.push(e.message));
  const ready = () =>
    page.waitForFunction(() =>
      document
        .querySelector("#status")
        ?.textContent?.startsWith("Solution verified"),
    );
  // Read each fixture by face. Both are a single physical right turn from home.
  const inputs = {
    2: "WGWG RRRR GYGY YBYB OOOO WBWB",
    3: "WWGWWGWWG RRRRRRRRR GGYGGYGGY YYBYYBYYB OOOOOOOOO WBBWBBWBB",
  };
  await page.goto(demo.href);
  await ready();
  await page.locator("#configure").click();
  await page.locator("#entry-tools summary").click();
  for (const size of [3, 2] as const) {
    await page.locator(`#size${size}`).click();
    await page.locator("#colors").fill("WR");
    await page.locator("#solve").click();
    assert.match(
      await page.locator("#status").textContent(),
      new RegExp(`exactly ${6 * size * size}`),
    );
    await page.locator("#mode-example").click();
    await page.locator("#mode-edit").click();
    assert.equal(await page.locator("#colors").inputValue(), "WR");
    await page.locator("#colors").fill(inputs[size]);
    await page.locator(`#size${size === 2 ? 3 : 2}`).click();
    await page.locator(`#size${size}`).click();
    assert.equal(await page.locator("#colors").inputValue(), inputs[size]);
    await page.locator("#solve").click();
    await ready();
    assert.equal(await page.locator("#count").textContent(), "0 / 1 moves");
    await page.locator("#next").click();
    await page.waitForFunction(() =>
      document.querySelector("#turn-name")?.textContent?.startsWith("Solved."),
    );
    // Repainting white onto a white sticker must keep the verified solution.
    await page.locator("#net button").first().click();
    assert.equal(await page.locator("#count").textContent(), "1 / 1 moves");
    await page.getByRole("button", { name: /^Red \d/ }).click();
    await page.locator("#net button").first().click();
    assert.match(await page.locator("#status").textContent(), /color counts/);
    assert.equal(await page.locator("#steps button").count(), 0);
    await page.getByRole("button", { name: /^White \d/ }).click();
  }
  // The first generated scramble is a whole-cube rotation of a solved 2×2.
  await page.evaluate(() => {
    const draws = [3, 14, 0, 2, 0, 2, 0, 2, 0, 2, 3, 0, 0, 2, 0, 2, 0, 2, 0, 2];
    const original = Math.random;
    try {
      Math.random = () => {
        const move = draws.shift();
        if (move === undefined) throw Error("Unexpected scramble retry.");
        return (move + 0.5) / 18;
      };
      document.getElementById("new-example")?.click();
    } finally {
      Math.random = original;
    }
  });
  await ready();
  assert.ok((await page.locator("#steps button").count()) > 0);
  // A failure to create a WebGL context must still leave a usable player.
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      if (type === "webgl2") throw new Error("Context creation denied");
      return Reflect.apply(original, this, [type, ...args]);
    };
  });
  await page.goto(demo.href);
  await ready();
  assert.equal(await page.locator(".vinyl").count(), 54);
  await page.locator("#next").click();
  await page.waitForFunction(() =>
    document.querySelector("#count")?.textContent?.startsWith("1 /"),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
console.log(
  "Sticker entry, draft recovery, rotated scrambles and renderer fallback passed.",
);
