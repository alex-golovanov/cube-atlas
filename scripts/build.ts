import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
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
  const result = await Bun.build({
    entrypoints: ["src/app.ts", "src/worker.ts"].map((path) =>
      fileURLToPath(new URL(path, root)),
    ),
    naming: "[name].[ext]",
    outdir: output,
    target: "browser",
    minify: true,
  });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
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
  const html = (await read("public/index.html"))
    .replace("/* THEME_BOOTSTRAP */", () => themeScript)
    .replace("/* THEME_TOKENS */", () => tokens)
    .replace("<!-- WORKTABLE -->", worktableMarkup);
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
  await Bun.write(`${output}third-party.txt`, notices.join("\n\n"));
}
if (import.meta.main) await build();
