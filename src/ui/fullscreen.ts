type ScreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};
type ScreenRoot = HTMLElement & { webkitRequestFullscreen?: () => void };

export function enableFullscreen(
  root: ScreenRoot,
  button: HTMLButtonElement,
  notice: HTMLElement,
  signal: AbortSignal,
  onChange: (active: boolean) => void,
) {
  const doc: ScreenDocument = root.ownerDocument;
  const tree = root.getRootNode() as Document | ShadowRoot;
  const label = button.querySelector("span");
  const native = () =>
    tree.fullscreenElement === root || doc.webkitFullscreenElement === root;
  let fallback = false;
  let pending = false;
  let expanded = false;
  let trigger: HTMLElement | null = null;
  let scrollY = 0;
  let exitFailed = false;
  function sync() {
    if (signal.aborted) return;
    const active = native() || fallback;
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
    if (expanded === active) return;
    expanded = active;
    onChange(active);
    // The local masthead is visible only while an embedded view is expanded.
    const focus = active ? button : trigger;
    if (focus?.isConnected) focus.focus({ preventScroll: true });
    if (!active) trigger = null;
  }
  function exitFallback() {
    fallback = false;
    sync();
    window.scrollTo(0, scrollY);
  }
  async function toggle() {
    if (pending || signal.aborted) return;
    if (fallback) return exitFallback();
    pending = true;
    exitFailed = false;
    try {
      if (native()) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else doc.webkitExitFullscreen?.();
      } else {
        const focused = tree.activeElement ?? doc.activeElement;
        trigger =
          focused instanceof HTMLElement && focused !== doc.body
            ? focused
            : button;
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
  }
  button.addEventListener("click", toggle, { signal });
  for (const event of ["fullscreenchange", "webkitfullscreenchange"])
    doc.addEventListener(event, sync, { signal });
  // Older WebKit can report a rejected prefixed request only through this event.
  root.addEventListener(
    "webkitfullscreenerror",
    () => {
      if (!native()) fallback = true;
      sync();
    },
    { signal },
  );
  doc.addEventListener(
    "keydown",
    (event) => {
      if (
        fallback &&
        event.key === "Escape" &&
        !root.querySelector("dialog[open]")
      )
        exitFallback();
    },
    { signal },
  );
  sync();
  return toggle;
}
