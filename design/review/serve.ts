import { buildReviews } from "./build";

await buildReviews();
const names = new Set([
  "index.html",
  "worktable.html",
  "lesson.html",
  "player.html",
]);
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(Bun.env.REVIEW_PORT ?? 4348),
  fetch(request) {
    const name = new URL(request.url).pathname.slice(1) || "index.html";
    if (!names.has(name)) return new Response("Not found", { status: 404 });
    return new Response(Bun.file(new URL(`./dist/${name}`, import.meta.url)), {
      headers: { "Cache-Control": "no-store" },
    });
  },
});
console.log(String(server.url));
