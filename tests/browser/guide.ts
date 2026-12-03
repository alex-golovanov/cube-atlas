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
        document.querySelectorAll("#stage-list button").length === n,
      n,
    );
  const stageIndex = () =>
    page
      .locator("#stage-list button")
      .evaluateAll((buttons: Element[]) =>
        buttons.findIndex((b) => b.hasAttribute("aria-current")),
      );
  const chooseStage = async (i: number) => {
    await el("stage-open").click();
    await page.locator("#stage-list button").nth(i).click();
  };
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
  assert.equal(await page.locator("input[type=radio]").count(), 0);
  assert.equal(
    await page
      .locator(".transport button")
      .allTextContents()
      .then((labels: string[]) => labels.join("").trim()),
    "",
  );
  await page.getByRole("button", { name: "Play", exact: true }).click();
  assert.ok(await el("icon-pause").isVisible());
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await count(1);
  await page
    .getByRole("button", { name: "Previous move", exact: true })
    .click();
  await count(0);
  assert.ok(await el("icon-play").isVisible());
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
  assert.equal(await el("play").getAttribute("aria-label"), "Play");
  assert.equal(await el("lesson-focus-label").textContent(), "Check your cube");
  assert.equal(await stageIndex(), 0);
  await el("fullscreen").click();
  await expanded(false);
  await page.setViewportSize({ width: 768, height: 1024 });
  await el("fullscreen").click();
  await expanded(true);
  assert.ok(await fit());
  assert.equal(await el("next").getAttribute("aria-label"), "Next stage");
  await el("next").tap();
  assert.equal(await stageIndex(), 1);
  await chooseStage(6);
  await el("lesson-back").click();
  assert.equal(await stageIndex(), 5);
  await el("fullscreen").click();
  await expanded(false);
  assert.equal(await stageIndex(), 5);
  await el("size2").click();
  await stages(3);
  assert.equal(await el("model-name").textContent(), "Pocket cube");
  assert.equal(new URL(page.url()).searchParams.get("size"), "2");
  await page.reload();
  await stages(3);
  assert.equal(await el("learn-mode").getAttribute("aria-pressed"), "true");
  const faceLabels = () => page.locator(".view-face:visible").allTextContents();
  assert.deepEqual((await faceLabels()).sort(), ["Front", "Right", "Top"]);
  await el("bottom-view").tap();
  assert.deepEqual((await faceLabels()).sort(), ["Back", "Bottom", "Left"]);
  await el("front-view").tap();
  assert.ok(await el("piece-view").isVisible());
  await el("piece-view").tap();
  assert.equal((await faceLabels()).length, 3);
  for (let i = 0; i < 3; i++) {
    assert.equal(await stageIndex(), i);
    const turns = await page.locator("#steps button").count();
    for (let j = 1; j <= turns; j++) {
      await el("next").tap();
      await count(j);
    }
    if (i < 2) await el("next").tap();
  }
  assert.match(await el("turn-name").textContent(), /Solved/);
  await el("stage-open").click();
  await page.locator("#stage-list button").first().focus();
  await page.keyboard.press("Enter");
  assert.equal(await stageIndex(), 0);
  await el("learn-mode").focus();
  await page.keyboard.press("ArrowLeft");
  assert.equal(await el("solver-mode").getAttribute("aria-pressed"), "true");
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
    await chooseStage(i);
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
  assert.equal(await el("stage-nav").isVisible(), false);

  await el("practice-example").tap();
  await stages(3);
  assert.equal(await el("learn-mode").getAttribute("aria-pressed"), "true");
  await el("next").tap();
  await count(1);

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
  // Compare actual hit areas as the instruction wraps, stages change and Next
  // becomes Next stage. Measure in the viewport so unexpected page scrolling fails too.
  const navigationBounds = () =>
    page.evaluate(() =>
      [
        "stage-open",
        "lesson-back",
        "lesson-next",
        "prev",
        "play",
        "next",
        "steps",
      ].map((id) => {
        const box = document.getElementById(id)?.getBoundingClientRect();
        if (!box) throw new Error(id);
        return [box.x, box.y, box.width, box.height];
      }),
    );
  for (const [width, height, size] of [
    [320, 740, 2],
    [768, 1024, 3],
    [1024, 768, 2],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(new URL(`?mode=guide&size=${size}`, demo).href);
    await stages(size === 2 ? 3 : 7);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const baseline = await navigationBounds();
    for (const i of [1, 0, (size === 2 ? 3 : 7) - 1]) {
      await chooseStage(i);
      assert.deepEqual(await navigationBounds(), baseline);
      const turns = await stageMoves.count();
      if (turns) {
        await el("next").tap();
        await count(1);
        assert.deepEqual(await navigationBounds(), baseline);
        await stageMoves.last().click();
        await count(turns);
        assert.deepEqual(await navigationBounds(), baseline);
      }
    }
  }
  await page.setViewportSize({ width: 768, height: 1024 });
  for (const [size, method, stageCount] of [
    [3, "cfop", 4],
    [2, "ortega", 3],
  ] as const) {
    await page.goto(new URL(`?mode=guide&size=${size}`, demo).href);
    await el("method-alternative").click();
    await stages(stageCount);
    assert.equal(new URL(page.url()).searchParams.get("method"), method);
    await page.reload();
    await stages(stageCount);
    assert.equal(
      await el("method-alternative").getAttribute("aria-pressed"),
      "true",
    );
    assert.match(
      await el("method-summary").textContent(),
      new RegExp(method, "i"),
    );
    for (let i = 0; i < stageCount; i++) {
      await chooseStage(i);
      if (await stageMoves.count()) {
        await stageMoves.last().click();
        await count(await stageMoves.count());
      }
    }
    assert.match(await el("turn-name").textContent(), /Solved/);
    await el("method-beginner").click();
    await stages(size === 2 ? 3 : 7);
    await count(0);
    assert.equal(await stageIndex(), 0);
    assert.equal(new URL(page.url()).searchParams.has("method"), false);
    await el("next").click();
    await count(1);
    await el("method-alternative").click();
    await stages(stageCount);
    await count(0);
    await el("solver-mode").click();
    assert.equal(await el("guide-methods").isVisible(), false);
    assert.equal(await el("stage-nav").isVisible(), false);
  }
  await el("mode-edit").click();
  await page.locator("#entry-tools summary").click();
  const physical = "WGWG RRRR GYGY YBYB OOOO WBWB";
  await el("colors").fill(physical);
  await el("learn-mode").click();
  await stages(3);
  assert.equal(
    await el("method-alternative").getAttribute("aria-pressed"),
    "true",
  );
  await el("next").tap();
  await count(1);
  await el("method-beginner").click();
  await stages(3);
  await el("method-alternative").click();
  await count(0);
  assert.equal(
    await el("method-alternative").getAttribute("aria-pressed"),
    "true",
  );
  await el("solver-mode").click();
  assert.equal(await el("colors").inputValue(), physical);
  assert.deepEqual(errors, []);
  console.log(
    `Guide stages, physical input, restoration, tablet rotation and fullscreen passed (native entry: ${native}).`,
  );
} finally {
  await browser.close();
}
