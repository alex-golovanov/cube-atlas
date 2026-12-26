export function createMoveHighlight() {
  const marker = document.createElement("span");
  marker.className = "move-highlight";
  marker.setAttribute("aria-hidden", "true");

  /** Measure once, then paint from the same angular progress as the cube layer. */
  return function moveHighlight(button?: HTMLButtonElement) {
    const from = marker.isConnected
      ? marker.getBoundingClientRect()
      : undefined;
    const opacity = from ? Number(getComputedStyle(marker).opacity) : 0;
    let dx = 0;
    let dy = 0;
    if (button) {
      button.append(marker);
      marker.style.transform = "";
      if (from) {
        const to = marker.getBoundingClientRect();
        dx = from.left + from.width / 2 - (to.left + to.width / 2);
        dy = from.top + from.height / 2 - (to.top + to.height / 2);
      }
    }

    return (progress: number) => {
      const remaining = 1 - progress;
      if (button) {
        // The centre tracks the layer exactly. The outline gently flexes around it.
        const flex =
          0.065 *
          Math.sin(2 * Math.PI * progress) *
          Math.sin(Math.PI * progress);
        marker.style.transform = remaining
          ? `translate(${dx * remaining}px, ${dy * remaining}px) scale(${1 + flex}, ${1 - flex})`
          : "";
        marker.style.opacity = String(1 - (1 - opacity) * remaining);
      } else if (remaining) {
        marker.style.opacity = String(opacity * remaining);
      } else {
        marker.remove();
      }
    };
  };
}
