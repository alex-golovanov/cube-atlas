/** Run opt-in checks against a local build using an existing Playwright Core. */
export const demo = new URL(Bun.env.CUBE_DEMO_URL ?? "http://127.0.0.1:4328/");
if (
  demo.protocol !== "http:" ||
  !["localhost", "127.0.0.1", "[::1]"].includes(demo.hostname)
)
  throw new Error("CUBE_DEMO_URL must be a loopback HTTP address.");

export async function launchBrowser() {
  const playwright = Bun.env.PLAYWRIGHT_CORE_PATH;
  if (!playwright || Bun.env.CODEX_SANDBOX === "seatbelt")
    throw new Error(
      "Set PLAYWRIGHT_CORE_PATH and run the isolated browser check outside Seatbelt.",
    );
  const engine = Bun.env.CUBE_BROWSER ?? "chromium";
  if (engine !== "chromium" && engine !== "webkit")
    throw new Error("CUBE_BROWSER must be chromium or webkit.");
  const engines = await import(playwright);
  return engines[engine].launch({ headless: true });
}

export function onlyDemoOrigin(route: {
  request(): { url(): string };
  continue(): Promise<void>;
  abort(): Promise<void>;
}) {
  return new URL(route.request().url()).origin === demo.origin
    ? route.continue()
    : route.abort();
}
