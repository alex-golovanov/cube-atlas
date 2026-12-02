export const directions = ["worktable", "lesson", "player"] as const;
export type Direction = (typeof directions)[number];
const paths = {
  previous: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  edit: "M3 15v6h6l12-12-6-6zM12 6l6 6",
  shuffle:
    "M3 6h3c6 0 6 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3-1 4-3m4-6c1-2 2-3 5-3h2m-4-4 4 4-4 4",
  book: "M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3zM12 6v15",
  close: "M5 5l14 14m0-14L5 19",
  orbit: "M3 14c1-5 13-9 17-6s-1 7-6 9M6 17c0-3 1-4 3-6M3 14l1 5 5-2",
};
const icon = (key: keyof typeof paths) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
const btn = (
  id: string,
  label: string,
  look = "outline",
  glyph?: keyof typeof paths,
) =>
  `<button id="${id}" type="button" aria-label="${label}" class="bt ${look}">${glyph ? icon(glyph) : ""}<span>${label}</span></button>`;
const mark =
  '<svg class="mark" aria-hidden="true" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="m18 2 14 8v16l-14 8-14-8V10zM4 10l14 8 14-8M18 18v16M11 6l14 8v8M11 14v16M4 18l14 8 14-8"/></svg>';
const sizes =
  '<fieldset class="sizes" aria-label="Cube size"><button type="button" id="size3">3×3</button><button type="button" id="size2">2×2</button></fieldset>';
const guide = `<dialog id="guide"><header><h2>Move guide</h2>${btn("guide-close", "Close", "ghost", "close")}</header><p>Keep the original up and front faces as your reference. Imagine looking straight at the face you are turning.</p><dl><dt>U · D</dt><dd>Up and down</dd><dt>R · L</dt><dd>Right and left</dd><dt>F · B</dt><dd>Front and back</dd><dt>R</dt><dd>Right face clockwise, 90°</dd><dt>R′</dt><dd>Right face counterclockwise, 90°</dd><dt>R2</dt><dd>Right face halfway around, 180°</dd></dl></dialog>`;
const transport = `<div class="transport"><div class="buttons">${btn("prev", "Previous", "outline", "previous")}<button class="bt action" id="play" type="button">Play</button>${btn("next", "Next", "outline", "next")}</div><span class="count mono" id="count"></span></div><div class="meter" id="meter" aria-hidden="true"></div>`;
const stage = `<div id="viewport" tabindex="0" role="application" aria-label="3D cube. Drag or use arrow keys to rotate."><div class="stage-head"><span id="model-name"></span><button type="button" id="reset-view" class="icon" aria-label="Reset camera" title="Reset camera">${icon("reset")}</button></div><span class="hint">${icon("orbit")} Drag to rotate</span></div>`;
const steps = '<fieldset id="steps" aria-label="Jump to a move"></fieldset>';
const cue = `<div class="cue"><span class="notation" id="notation" aria-hidden="true"></span><div class="cue-text" aria-live="polite" aria-atomic="true"><span id="move-number" class="meta"></span><h2 id="turn-name"></h2></div></div>`;
function setup(inline: boolean) {
  const name = inline ? "aside" : "dialog";
  return `<${name} id="setup" aria-label="Cube setup"><header><h2>Cube setup</h2>${inline ? "" : btn("setup-close", "Close", "ghost", "close")}</header>
    <fieldset class="tabs" aria-label="State source"><button id="mode-example" type="button">Example</button><button id="mode-edit" type="button">My cube</button></fieldset>
    <div id="edit-controls" hidden><details><summary>How to orient each face</summary><p id="pose"></p></details><p>Pick a color, then paint its stickers.</p><fieldset id="palette" aria-label="Sticker color"></fieldset></div>
    <div id="example-controls"><p>Compare the six faces with the 3D view.</p></div>
    <div class="net-box"><fieldset id="net" aria-label="Unfolded cube"></fieldset></div>
    <div id="entry-tools" hidden><details><summary>Paste face colors</summary><label for="colors">Use W R G Y O B in face order U R F D L B.</label><textarea id="colors" rows="3"></textarea>${btn("apply", "Apply colors")}</details>${btn("solve", "Solve my cube", "action")}</div>
    <span id="status" role="status"></span></${name}>`;
}
export function template(d: Direction) {
  const body =
    d === "worktable"
      ? `<div class="work-grid"><div class="work-left">${stage}${cue}${transport}<section class="sequence"><h3>Move sequence</h3>${steps}</section></div>${setup(true)}</div>`
      : d === "lesson"
        ? `<div class="lesson-grid"><section class="lesson-copy">${cue}<section class="sequence"><h3>Your solution</h3>${steps}</section></section><section class="lesson-figure">${stage}${transport}</section></div>${setup(false)}`
        : `<section class="compact-figure">${stage}<div class="dock">${cue}${transport}</div></section><section class="strip"><h3>Move sequence</h3>${steps}</section>${setup(false)}`;
  return `<main class="shell ${d}"><header class="mast"><div class="title">${mark}<h1>Cube solver</h1></div><div class="mast-tools">${sizes}${btn("guide-open", "Move guide", "ghost", "book")}</div></header>
    <div class="toolbar"><span class="source" id="source-name">Example</span><div>${btn("new-example", "Scramble", "ghost", "shuffle")}${btn("configure", "Enter cube", "outline", "edit")}</div></div>
    ${body}</main>${guide}`;
}
