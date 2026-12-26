import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { openingCubes } from "../../scripts/openings";
import { directions, template } from "./templates";

const path = (p: string) => new URL(p, import.meta.url);
const read = (p: string) => Bun.file(path(p)).text();
const data = async (p: string) =>
  Buffer.from(await Bun.file(path(p)).arrayBuffer()).toString("base64");
export async function buildReviews() {
  await mkdir(path("./dist/"), { recursive: true });
  const worker = await Bun.build({
    entrypoints: [fileURLToPath(path("../../src/worker.ts"))],
    minify: true,
    target: "browser",
  });
  if (!worker.success) throw new Error(worker.logs.join("\n"));
  const workerSource = await worker.outputs[0].text();
  const app = await Bun.build({
    define: { OPENING_CUBES: JSON.stringify(openingCubes()) },
    entrypoints: [fileURLToPath(path("./review.ts"))],
    minify: true,
    target: "browser",
    plugins: [
      {
        name: "portable review worker",
        setup(build) {
          build.onResolve({ filter: /^\.\/worker-client$/ }, () => ({
            path: "embedded",
            namespace: "cube-review",
          }));
          build.onLoad({ filter: /.*/, namespace: "cube-review" }, () => ({
            loader: "js",
            contents: `const url=URL.createObjectURL(new Blob([${JSON.stringify(workerSource)}],{type:"text/javascript"}));export const createSolverWorker=()=>new Worker(url);`,
          }));
        },
      },
    ],
  });
  if (!app.success) throw new Error(app.logs.join("\n"));
  const script = (await app.outputs[0].text()).replace(
    /<\/script/gi,
    "<\\/script",
  );
  const fonts = `@font-face{font-family:'Recursive Variable';font-weight:300 1000;src:url(data:font/woff2;base64,${await data("../../public/fonts/recursive.woff2")}) format('woff2')}@font-face{font-family:'Archivo Variable';font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${await data("../../public/fonts/archivo.woff2")}) format('woff2')}`;
  const base = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><script>${await read("../../public/theme.js")}</script><style>${fonts}\n${await read("../../public/theme.css")}</style><link rel="icon" href="data:,">`;
  const licenses = await Promise.all(
    [
      "../../public/fonts/Recursive-OFL",
      "../../public/fonts/Archivo-OFL",
      "../../node_modules/three/LICENSE",
    ].map(read),
  );
  const names = {
    worktable: "Worktable",
    lesson: "Move lesson",
    player: "Compact player",
  };
  for (const d of directions) {
    const html = `${base}<title>${names[d]} · Cube solver</title><style>${await read("../../public/style.css")}
${await read("./layout.css")}</style></head><body>${template(d)}<script type="module">${script}</script><script type="text/plain" id="licenses">${licenses.join("\n\n")}</script></body></html>`;
    await Bun.write(path(`./dist/${d}.html`), html);
  }
  const descriptions = {
    worktable:
      "Compare the unfolded net with the cube while entering stickers.",
    lesson:
      "Read the physical turn and its place in the solution beside the cube.",
    player:
      "Follow the turns inside a compact figure with a single control dock.",
  };
  const cards = [];
  for (const d of directions) {
    const capture = Bun.file(path(`./screens/${d}.jpg`));
    const img = (await capture.exists())
      ? `<img alt="Dark desktop layout of ${names[d]}" src="data:image/jpeg;base64,${await data(`./screens/${d}.jpg`)}">`
      : "";
    cards.push(
      `<a href="./${d}.html"><figure>${img}<figcaption><h2>${names[d]}</h2><p>${descriptions[d]}</p></figcaption></figure></a>`,
    );
  }
  const index = `${base}<title>Cube solver · Layout review</title><style>main{max-width:1220px;margin:6vh auto;padding:0 24px}h1,h2{font-family:var(--display);font-variation-settings:'wdth' 125,'wght' 700}h1{font-size:clamp(34px,4vw,58px);letter-spacing:-.05em;margin:0}p{line-height:1.55}.choices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin:30px 0}figure{margin:0}img{width:100%;height:auto;display:block;border-radius:6px;border:1px solid var(--border-c)}a{color:inherit;text-decoration:none}a:hover h2{text-decoration:underline;text-decoration-color:var(--accent)}h2{font-size:22px;margin-bottom:6px}figcaption p{font-size:14px;margin:0}@media(max-width:800px){.choices{grid-template-columns:1fr}}</style></head><body><main><h1>Cube solver layouts</h1><p>Open a layout to try the same five-move example, or enter your own cube.</p><div class="choices">${cards.join("")}</div></main><script>for(const a of document.links)a.search=location.search;</script></body></html>`;
  await Bun.write(path("./dist/index.html"), index);
}
if (import.meta.main) await buildReviews();
