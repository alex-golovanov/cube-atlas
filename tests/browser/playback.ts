import { demo, launchBrowser, onlyDemoOrigin } from "./local";

// Measure actual sticker rotations through the CSS3D renderer.
const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  await page.route("**/*", onlyDemoOrigin);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      return type === "webgl2"
        ? null
        : Reflect.apply(original, this, [type, ...args]);
    };
  });
  for (const size of [3, 2]) {
    const url = new URL(demo);
    url.searchParams.set("size", String(size));
    await page.goto(url.href);
    await page.waitForSelector("#steps button");
    await page.evaluate(async () => {
      const byId = (id: string) => document.getElementById(id) as HTMLElement;
      const buttons = [
        ...document.querySelectorAll<HTMLButtonElement>("#steps button"),
      ];
      function assert(value: boolean, message: string): asserts value {
        if (!value) throw Error(message);
      }
      const center = (node: Element) => {
        const r = node.getBoundingClientRect();
        return r.left + r.width / 2;
      };
      const axes = [...document.querySelectorAll<HTMLElement>(".vinyl")];
      assert(axes.length > 0, "CSS3D sticker transforms are required");
      const orientations = () =>
        axes.map((sticker) => {
          const m = new DOMMatrix(
            sticker.style.transform.slice(
              sticker.style.transform.indexOf("matrix3d"),
            ),
          );
          return [
            m.m11,
            m.m12,
            m.m13,
            m.m21,
            m.m22,
            m.m23,
            m.m31,
            m.m32,
            m.m33,
          ];
        });
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      async function trace(click: HTMLElement, from: number, to: number) {
        const before = orientations();
        const move = buttons[Math.max(from, to) - 1].textContent || "";
        const radians = move.endsWith("2") ? Math.PI : Math.PI / 2;
        click.click();
        assert(
          buttons.every((button) => !button.disabled),
          "Sequence locked during a turn",
        );
        let samples = 0;
        const deadline = performance.now() + 3000;
        while (byId("count").textContent?.startsWith(`${from} /`)) {
          assert(performance.now() < deadline, "Turn never completed");
          await frame();
          if (!byId("count").textContent?.startsWith(`${from} /`)) break;
          // For two rotation matrices, trace(AᵀB) = 1 + 2 cos(angle).
          const angle = Math.max(
            ...orientations().map((m, i) => {
              const trace = m.reduce((sum, v, j) => sum + v * before[i][j], 0);
              return Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2)));
            }),
          );
          const fraction = angle / radians;
          if (fraction < 0.02 || fraction > 0.98) continue;
          const marker = document.querySelector<HTMLElement>(".move-highlight");
          if (!marker) throw Error("Cube turned without a sequence marker");
          const a = from && center(buttons[from - 1]),
            b = to && center(buttons[to - 1]);
          const traveled =
            from && to
              ? (center(marker) - a) / (b - a)
              : to
                ? Number(marker.style.opacity)
                : 1 - Number(marker.style.opacity);
          assert(
            Math.abs(fraction - traveled) < 0.004,
            "Marker and cube displayed different fractions of the same turn",
          );
          const meter =
            Number(byId("meter").style.getPropertyValue("--progress")) *
            buttons.length;
          assert(
            Math.abs(meter - (from + (to - from) * fraction)) < 0.004,
            "Progress and cube diverged",
          );
          samples++;
        }
        assert(samples > 0, "No intermediate frames sampled");
        assert(
          byId("count").textContent?.startsWith(`${to} /`) === true,
          "Wrong final position",
        );
        assert(
          document.querySelector("#steps [aria-current=step]") ===
            (buttons[to - 1] ?? null),
          "Wrong selected button",
        );
        if (to) {
          const marker = document.querySelector(".move-highlight");
          assert(
            marker !== null &&
              Math.abs(center(marker) - center(buttons[to - 1])) < 0.1,
            "Outline did not settle with cube",
          );
        }
      }
      await trace(buttons[0], 0, 1);
      for (let position = 1; position < buttons.length; position++)
        await trace(byId("next"), position, position + 1);
      for (let position = buttons.length; position > 0; position--)
        await trace(byId("prev"), position, position - 1);
    });
  }
} finally {
  await browser.close();
}
console.log(
  "Cube angle, outline and progress agree during forward and reverse turns on both sizes.",
);
