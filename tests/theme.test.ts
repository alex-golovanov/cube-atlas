import { expect, test } from "bun:test";
import { runInNewContext } from "node:vm";

const bootstrap = await Bun.file(
  new URL("../public/theme.js", import.meta.url),
).text();

// Execute the exact inline script used before styles and the main application load.
function openPlayer(
  mode: "standalone" | "same-origin" | "cross-origin",
  search = "",
  saved: string | null = null,
) {
  const root = { dataset: {} as { theme?: string } };
  const host = { dataset: {} as { theme?: string } };
  const page = {};
  const parent =
    mode === "standalone"
      ? page
      : {
          get document() {
            if (mode === "cross-origin")
              throw new Error("Blocked by same-origin policy");
            return { documentElement: host };
          },
        };
  const events = new EventTarget();
  let changed = () => {};
  runInNewContext(bootstrap, {
    document: { documentElement: root },
    window: page,
    parent,
    location: { search },
    URLSearchParams,
    localStorage: { getItem: () => saved },
    addEventListener: events.addEventListener.bind(events),
    MutationObserver: class {
      constructor(callback: () => void) {
        changed = callback;
      }
      observe() {}
    },
  });
  return {
    theme: () => root.dataset.theme,
    setHost(theme?: string) {
      host.dataset.theme = theme;
      changed();
    },
    message(source: object, theme: string) {
      events.dispatchEvent(
        Object.assign(new Event("message"), {
          source,
          data: { type: "axgv:cube-theme", theme },
        }),
      );
    },
    parent,
  };
}

test("standalone first paint takes the saved AXGV choice, or leaves CSS to follow the OS", () => {
  expect(openPlayer("standalone", "", "dark").theme()).toBe("dark");
  expect(openPlayer("standalone", "", "light").theme()).toBe("light");
  expect(openPlayer("standalone", "", "system").theme()).toBeUndefined();
  expect(openPlayer("standalone", "?preview=dark", "light").theme()).toBe(
    "dark",
  );
});
test("same-origin frames follow live host choice and its removal", () => {
  const player = openPlayer("same-origin", "?theme=dark", "light");
  expect(player.theme()).toBeUndefined();
  player.setHost("light");
  expect(player.theme()).toBe("light");
  player.setHost("dark");
  expect(player.theme()).toBe("dark");
  player.setHost();
  expect(player.theme()).toBeUndefined();
});
test("cross-origin frames take the initial host hint and accept updates only from the parent", () => {
  const player = openPlayer("cross-origin", "?theme=dark", "light");
  expect(player.theme()).toBe("dark");
  player.message({}, "light");
  expect(player.theme()).toBe("dark");
  player.message(player.parent, "light");
  expect(player.theme()).toBe("light");
  player.message(player.parent, "unknown");
  expect(player.theme()).toBe("light");
  player.message(player.parent, "system");
  expect(player.theme()).toBeUndefined();
});
