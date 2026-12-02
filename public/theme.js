(() => {
  const root = document.documentElement;
  const query = new URLSearchParams(location.search);
  const explicit = (value) => value === "dark" || value === "light";
  if (parent === window && query.get("preview") === "dark") {
    root.dataset.theme = "dark";
    return;
  }
  let hostRoot;
  let supplied = query.get("theme");
  try {
    if (parent !== window) hostRoot = parent.document.documentElement;
  } catch {
    // Separate origins communicate only through the embedding API.
  }
  function sync() {
    let choice = hostRoot ? hostRoot.dataset.theme : supplied;
    if (parent === window && !explicit(choice)) {
      try {
        choice = localStorage.getItem("theme");
      } catch {}
    }
    if (explicit(choice)) root.dataset.theme = choice;
    else delete root.dataset.theme;
  }
  sync();
  if (hostRoot)
    new MutationObserver(sync).observe(hostRoot, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
  if (!hostRoot && parent !== window) {
    addEventListener("message", (e) => {
      if (e.source !== parent || e.data?.type !== "axgv:cube-theme") return;
      if (e.data.theme !== "system" && !explicit(e.data.theme)) return;
      supplied = e.data.theme;
      sync();
    });
  }
  addEventListener("storage", sync);
})();
