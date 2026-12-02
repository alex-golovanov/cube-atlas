import { build, output, publicFiles } from "./build";

await build();
const paths = new Set<string>(publicFiles);
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(Bun.env.PORT ?? 4328),
  fetch(request) {
    const path = new URL(request.url).pathname.slice(1) || "index.html";
    if (!paths.has(path)) return new Response("Not found", { status: 404 });
    return new Response(Bun.file(output + path), {
      headers: { "Cache-Control": "no-store" },
    });
  },
});
console.log(`Cube Atlas is running at ${server.url}`);
