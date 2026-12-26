import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { openingCubes } from "./openings";
import { worktableMarkup } from "./worktable";

const root = new URL("../", import.meta.url);
export const output = fileURLToPath(new URL("dist/", root));
export const publicFiles = [
  "index.html",
  "app.js",
  "worker.js",
  "style.css",
  "embed.js",
  "fonts/recursive.woff2",
  "fonts/archivo.woff2",
  "third-party.txt",
] as const;
const read = (path: string) => Bun.file(new URL(path, root)).text();

export async function build() {
  await mkdir(new URL("dist/fonts/", root), { recursive: true });
  const markup = worktableMarkup();
  const result = await Bun.build({
    entrypoints: ["standalone", "embed", "worker"].map((name) =>
      fileURLToPath(new URL(`src/${name}.ts`, root)),
    ),
    define: {
      WORKTABLE_MARKUP: JSON.stringify(worktableMarkup(true)),
      OPENING_CUBES: JSON.stringify(openingCubes()),
    },
    target: "browser",
    minify: true,
  });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
  function bundle(name: string) {
    const file = result.outputs.find((output) =>
      output.path.endsWith(`/${name}.js`),
    );
    if (!file) throw new Error(`Missing ${name} bundle`);
    return file;
  }
  await mkdir(`${output}embed`, { recursive: true });
  await Bun.write(`${output}app.js`, bundle("standalone"));
  await Bun.write(`${output}worker.js`, bundle("worker"));
  await Bun.write(`${output}embed/index.js`, bundle("embed"));
  await Bun.write(`${output}embed/worker.js`, bundle("worker"));
  for (const asset of [
    "style.css",
    "embed.js",
    "fonts/recursive.woff2",
    "fonts/archivo.woff2",
  ]) {
    await copyFile(new URL(`public/${asset}`, root), output + asset);
  }
  const themeScript = await read("public/theme.js");
  const tokens = await read("public/theme.css");
  const styles = [tokens, await read("public/style.css")]
    .join("\n")
    .replaceAll(":root", ".cube-atlas")
    .replace(/^body\s*\{/gm, ".cube-atlas {");
  await Bun.write(
    `${output}embed/style.css`,
    styles +
      `
.cube-atlas:not([data-expanded]) { background: transparent; }
.cube-atlas:not([data-expanded]) .mast { display: none; }
`,
  );
  const html = (await read("public/index.html"))
    .replace("/* THEME_BOOTSTRAP */", () => themeScript)
    .replace("/* THEME_TOKENS */", () => tokens)
    .replace("<!-- WORKTABLE -->", () => markup);
  await Bun.write(`${output}index.html`, html);
  const notices = [];
  for (const path of [
    "node_modules/three/LICENSE",
    "scripts/ui/LICENSE.md",
    "public/fonts/Archivo-OFL",
    "public/fonts/Recursive-OFL",
  ]) {
    notices.push(`${path}\n\n${await read(path)}`);
  }
  const licenses = notices.join("\n\n");
  await Bun.write(`${output}embed/third-party.txt`, licenses);
  await Bun.write(`${output}third-party.txt`, licenses);
}
if (import.meta.main) await build();
