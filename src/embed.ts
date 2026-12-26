import { type CubeHost, startCube } from "./app";

declare const WORKTABLE_MARKUP: string;

export function mount(container: HTMLElement, options: CubeHost) {
  container.classList.add("cube-atlas");
  container.innerHTML = WORKTABLE_MARKUP;
  return startCube(container, options);
}
