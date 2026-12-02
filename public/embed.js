/** Mount Cube Solver on an AXGV-style host, including across origins.
 * Returns a cleanup function for hosts with client-side navigation.
 */
export function embedCube(container, address) {
  const root = document.documentElement;
  const choice = () => {
    const value = root.dataset.theme;
    return value === "dark" || value === "light" ? value : "system";
  };
  const url = new URL(address, location.href);
  if (!["http:", "https:"].includes(url.protocol))
    throw new Error("Use an HTTP(S) cube URL.");
  url.searchParams.set("theme", choice());
  const frame = document.createElement("iframe");
  frame.title = "Interactive cube solver";
  frame.allow = "fullscreen";
  frame.allowFullscreen = true;
  frame.style.cssText = "width:100%;height:850px;border:0;display:block";
  frame.src = url.href;
  function notify() {
    frame.contentWindow?.postMessage(
      { type: "axgv:cube-theme", theme: choice() },
      url.origin,
    );
  }
  frame.addEventListener("load", notify);
  const observer = new MutationObserver(notify);
  observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  container.append(frame);
  return () => {
    observer.disconnect();
    frame.remove();
  };
}
