type ScreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};
type ScreenRoot = HTMLElement & { webkitRequestFullscreen?: () => void };

export function enableFullscreen(
  button: HTMLButtonElement,
  notice: HTMLElement,
) {
  const doc: ScreenDocument = document;
  const root: ScreenRoot = doc.documentElement;
  const label = button.querySelector("span");
  const native = () => doc.fullscreenElement ?? doc.webkitFullscreenElement;
  let fallback = false;
  let pending = false;
  let scrollY = 0;
  let exitFailed = false;
  function sync() {
    const active = Boolean(native() || fallback);
    root.toggleAttribute("data-expanded", active);
    button.setAttribute("aria-pressed", String(active));
    const text = active ? "Exit full screen" : "Full screen";
    button.setAttribute("aria-label", text);
    button.title = text;
    if (label) label.textContent = text;
    notice.hidden = !fallback && !(exitFailed && native());
    notice.textContent = fallback
      ? "Expanded to the available browser area."
      : "Use the browser’s full-screen control to exit.";
  }
  function exitFallback() {
    fallback = false;
    sync();
    window.scrollTo(0, scrollY);
    button.focus({ preventScroll: true });
  }
  button.addEventListener("click", async () => {
    if (pending) return;
    if (fallback) return exitFallback();
    pending = true;
    exitFailed = false;
    try {
      if (native()) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else doc.webkitExitFullscreen?.();
      } else {
        scrollY = window.scrollY;
        try {
          if (root.requestFullscreen) await root.requestFullscreen();
          else if (
            root.webkitRequestFullscreen &&
            doc.webkitFullscreenEnabled !== false
          )
            root.webkitRequestFullscreen();
          else fallback = true;
        } catch {
          fallback = true;
        }
      }
    } catch {
      exitFailed = true;
    } finally {
      pending = false;
      sync();
    }
  });
  for (const event of ["fullscreenchange", "webkitfullscreenchange"])
    doc.addEventListener(event, sync);
  // Older WebKit can report a rejected prefixed request only through this event.
  doc.addEventListener("webkitfullscreenerror", () => {
    if (!native()) fallback = true;
    sync();
  });
  doc.addEventListener("keydown", (event) => {
    if (
      fallback &&
      event.key === "Escape" &&
      !doc.querySelector("dialog[open]")
    )
      exitFallback();
  });
  sync();
}
