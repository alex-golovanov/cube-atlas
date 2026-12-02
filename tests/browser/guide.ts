import { strict as assert } from "node:assert";
import { demo, launchBrowser, onlyDemoOrigin } from "./local";

const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 768 },
    hasTouch: true,
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  const errors: string[] = [];
  page.on("pageerror", (e: Error) => errors.push(e.message));
  await page.route("**/*", onlyDemoOrigin);
  const el = (id: string) => page.locator(`#${id}`);
  const count = (n: number) =>
    page.waitForFunction(
      (pos: number) =>
        document.querySelector("#count")?.textContent?.startsWith(`${pos} /`),
      n,
    );
  const expanded = (yes: boolean) =>
    page.waitForFunction(
      (expected: boolean) =>
        document.documentElement.hasAttribute("data-expanded") === expected,
      yes,
    );
  const stages = (n: number) =>
    page.waitForFunction(
      (n: number) =>
        document.querySelectorAll("#lesson-select option").length === n,
      n,
    );
  const fit = () =>
    page.evaluate(() => {
      const main = document.querySelector("main");
      return (
        main &&
        main.scrollWidth <= main.clientWidth &&
        document.documentElement.scrollWidth <= innerWidth
      );
    });
  await page.goto(demo.href);
  await el("next").click();
  await count(1);
  await el("fullscreen").click();
  await expanded(true);
  const native = await page.evaluate(() =>
    Boolean(
      document.fullscreenElement ||
        (document as Document & { webkitFullscreenElement?: Element })
          .webkitFullscreenElement,
    ),
  );
  await el("learn-mode").click();
  await stages(7);
  assert.equal(await el("setup").isVisible(), false);
  assert.ok((await el("lesson-method").textContent()).length > 20);
  await el("next").click();
  await count(1);
  await el("solver-mode").click();
  await count(1);
  await el("learn-mode").click();
  await count(1);
  assert.ok(await fit());
  const stageMoves = page.locator("#steps button");
  const total = await stageMoves.count();
  await stageMoves.nth(total - 2).click();
  await count(total - 1);
  await el("play").click();
  await count(total);
  assert.equal(await el("play").textContent(), "Play");
  assert.equal(await el("lesson-focus-label").textContent(), "Check your cube");
  assert.equal(await el("lesson-select").inputValue(), "0");
  await el("fullscreen").click();
  await expanded(false);
  await page.setViewportSize({ width: 768, height: 1024 });
  await el("fullscreen").click();
  await expanded(true);
  assert.ok(await fit());
  await el("lesson-next").click();
  assert.equal(await el("lesson-select").inputValue(), "1");
  await el("lesson-select").selectOption("6");
  await el("lesson-back").click();
  assert.equal(await el("lesson-select").inputValue(), "5");
  await el("fullscreen").click();
  await expanded(false);
  assert.equal(await el("lesson-select").inputValue(), "5");
  await el("size2").click();
  await stages(3);
  assert.equal(await el("model-name").textContent(), "Pocket cube");
  await el("solver-mode").click();
  await el("mode-edit").click();
  await page.locator("#entry-tools summary").click();
  await el("colors").fill("bad");
  await el("learn-mode").click();
  assert.equal(await el("learn-mode").getAttribute("aria-pressed"), "false");
  assert.match(await el("status").textContent(), /exactly 24/);
  await el("colors").fill("WGWG RRRR GYGY YBYB OOOO WBWB");
  await el("learn-mode").click();
  await stages(3);
  for (let i = 0; i < 3; i++) {
    await el("lesson-select").selectOption(String(i));
    const steps = page.locator("#steps button");
    if (await steps.count()) {
      await steps.last().click();
      await count(await steps.count());
    }
  }
  assert.match(await el("turn-name").textContent(), /Solved/);
  await el("solver-mode").click();
  assert.equal(
    await el("colors").inputValue(),
    "WGWG RRRR GYGY YBYB OOOO WBWB",
  );
  await el("colors").fill("WWWW RRRR GGGG YYYY OOOO BBBB");
  await el("learn-mode").click();
  await page
    .getByText("Your cube is already solved.", { exact: true })
    .first()
    .waitFor();
  assert.equal(await el("lesson-select").isVisible(), false);

  // Simulate a host policy rejecting the native request. Each mode must remain operable.
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () =>
      Promise.reject(new Error("Full screen denied"));
  });
  const direct = new URL(demo);
  direct.searchParams.set("mode", "guide");
  await page.goto(direct.href);
  await stages(7);
  await el("fullscreen").click();
  await expanded(true);
  assert.ok(await el("screen-notice").isVisible());
  await page.setViewportSize({ width: 320, height: 700 });
  assert.ok(await fit());
  await el("next").click();
  await count(1);
  await el("guide-open").click();
  await page.keyboard.press("Escape");
  await expanded(true);
  await page.keyboard.press("Escape");
  await expanded(false);
  await el("solver-mode").click();
  await el("fullscreen").click();
  await expanded(true);
  await el("fullscreen").click();
  await expanded(false);
  assert.deepEqual(errors, []);
  console.log(
    `Guide stages, physical input, restoration, tablet rotation and fullscreen passed (native entry: ${native}).`,
  );
} finally {
  await browser.close();
}
