import "../../src/standalone";

// The two alternate studies put setup in a dialog. Worktable keeps it inline.
const setup = document.getElementById("setup");
if (setup instanceof HTMLDialogElement) {
  document.getElementById("configure")?.addEventListener("click", () => {
    setup.showModal();
    document.getElementById("mode-edit")?.focus();
  });
  document
    .getElementById("setup-close")
    ?.addEventListener("click", () => setup.close());
  const status = document.getElementById("status");
  if (status)
    new MutationObserver(() => {
      if (
        setup.open &&
        status.textContent === "Solution verified against all six faces."
      )
        setup.close();
    }).observe(status, { childList: true });
}

// The lesson study shows a scrolling list. Keep the active turn in that list.
const list = document.querySelector<HTMLElement>(".lesson #steps");
if (list) {
  new MutationObserver(() => {
    const active = list.querySelector<HTMLButtonElement>("[aria-current=step]");
    if (!active || list.scrollHeight <= list.clientHeight) return;
    const offset =
      active.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (offset < 0) list.scrollTop += offset;
    else if (offset + active.offsetHeight > list.clientHeight)
      list.scrollTop += offset + active.offsetHeight - list.clientHeight;
  }).observe(list, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-current"],
  });
}
