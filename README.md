# Cube Atlas

A browser-based solver for the **3×3×3 Rubik’s Cube** and the **2×2×2 Pocket Cube**. Enter the stickers you see on your cube, even if you have no idea how it was scrambled. Cube Atlas checks the arrangement, finds a solution and shows you how to turn each face in 3D.

<picture>
  <source
    media="(prefers-color-scheme: dark)"
    srcset="docs/images/worktable-dark.png"
  >
  <img
    src="docs/images/worktable-light.png"
    alt="The right face of a 3×3 cube rotating counterclockwise on move two, with the five-move sequence underneath and all six unfolded faces beside it."
    width="1160"
    height="796"
  >
</picture>

_The second turn of the built-in example. The outline moves along the sequence in time with the cube._

## Run locally

From the repository root, with Bun installed (tested with 1.4.2), run

```sh
bun install --frozen-lockfile --ignore-scripts
bun run dev
```

Open the [3×3 demo](http://127.0.0.1:4328/) or the [Pocket Cube demo](http://127.0.0.1:4328/?size=2). Both open with a five-move example. Under the cube, tap **›** for the next move, **‹** to undo a move, or **▶** to play the sequence. Select any move to replay it. Drag the cube to look around, or focus it and use the arrow keys.

## Learn the method

Select **Guide** to learn from the cube on screen. Under **Method**, choose the approach you want to practice. Changing methods restarts the lesson from the guide’s original stickers.

| Puzzle | Beginner (default) | Alternative |
| --- | --- | --- |
| 3×3 | [Layer by layer](http://127.0.0.1:4328/?mode=guide) builds the bottom cross, first layer, middle edges and last layer in seven stages. | [CFOP](http://127.0.0.1:4328/?mode=guide&method=cfop) builds the cross, inserts four corner–edge pairs, orients the top and permutes its pieces. This teaching version uses a small set of repeatable last-layer patterns. |
| 2×2 | [Layer by layer](http://127.0.0.1:4328/?size=2&mode=guide) completes the bottom layer, places the top corners and turns them into position. | [Ortega](http://127.0.0.1:4328/?size=2&mode=guide&method=ortega) builds one face, orients the opposite face and uses matching bars to recognize the final permutation of both layers. |

For background on the methods, see [J Perm’s CFOP tutorial](https://www.jperm.net/3x3/cfop) and the [Ortega algorithm sheets](https://speedcubedb.com/p/2x2/OrtegaPBL).

Each stage explains what to look for and how to recognize success. Step through its turns or press **Play**, which pauses at the end of the stage. Compare your cube with the checkpoint, then select **Next stage**. Open **Stages** above the cube and select a stage by name to load its starting position. **See bottom** shows the underside and **Front view** restores the starting view. During piece-placement steps, **Find marked piece** turns the view toward the ring on the target edge or corner. These controls move only the camera. Switching back to **Solver** restores your previous move.

On a tablet, select **Full screen** in either mode and rotate the device to suit your grip. **Exit full screen** returns to the page at the same move. When native full screen is unavailable, the player expands to its browser viewport. Inside an embed, that fallback fills the frame.

## Solve the cube in your hands

1. **Enter your stickers.** Choose the cube size and select **My cube**. Pick a color and paint the matching squares. Read each face from left to right, top to bottom. Keep Up above each side face. When reading Up, put Back at the top. When reading Down, put Front at the top.
2. **Check the entry.** The palette counts each color as you paint. Feedback identifies problems such as duplicate pieces, a single twisted corner or a flipped edge. The 3×3 takes its colors from the centers. The 2×2 assumes white/yellow, red/orange and green/blue are opposite pairs.
3. **Follow the turns.** Select **Solve my cube**. Keep the same Up and Front faces as your reference. Read clockwise or counterclockwise as if looking straight at the named face. For example, `R′` means turn the right face counterclockwise by 90°, and `R2` means turn it 180°.

**Try a one-turn solve.** In **My cube** on the 3×3, expand **Paste face colors**, paste the line below and select **Solve my cube**. Each group is one face in Up, Right, Front, Down, Left, Back order. The solution is `R′`.

```text
WWGWWGWWG RRRRRRRRR GGYGGYGGY YYBYYBYYB OOOOOOOOO WBBWBBWBB
```

## How the solver works

A TypeScript worker reads the stickers, checks whether the pieces can form a physical cube, and searches for a solution. Before showing a sequence, it replays every move on the original stickers and checks that all six faces finish solid. The search, fonts and Three.js renderer all run locally in the browser.

| Puzzle | Search                                                                                                                                                                        |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3×3×3  | A two-phase search first orients the pieces and places the four middle-layer edges, then solves the remaining permutations. The solution can be longer than the shortest one. |
| 2×2×2  | The search fixes one reference corner and deepens over turns of Up, Right and Front. This lets you start with the cube in any holding orientation.                            |

The [solver entry point](src/cube/solve.ts) takes a size and a sticker string. Its internal color IDs are `U R F D L B`. The painting and paste interfaces use the visible sticker colors. See [the two-phase algorithm](https://kociemba.org/math/twophase.htm) for the coordinate system behind the 3×3 search.

## Build and embed

Run `bun run build` and serve the contents of `dist/` together over HTTP(S). All asset URLs are relative, so the player can live in a subdirectory. WebGL 2 draws the cube, with a CSS 3D fallback. The development server rebuilds on startup and accepts an optional `PORT` environment variable.

```html
<iframe
  title="Cube Atlas interactive solver"
  src="/demos/cube-atlas/"
  loading="lazy"
  allow="fullscreen"
  allowfullscreen
  style="width: 100%; height: 850px; border: 0"
></iframe>
```

This example assumes the files are hosted at `/demos/cube-atlas/`. The player follows the system theme. In a same-origin frame it also follows the host’s explicit `data-theme="light"` or `data-theme="dark"` setting. For a separate player origin, copy the built `embed.js` to the host and replace the example URL below with the player’s address. The helper supplies the theme on first paint and forwards later changes.

```html
<div id="cube-player"></div>
<script type="module">
  import { embedCube } from "./embed.js";

  const unmount = embedCube(
    document.getElementById("cube-player"),
    "https://puzzles.example/demos/cube-atlas/"
  );
  // Call unmount() when removing the player.
</script>
```

### Use an embedded module

The build also creates `dist/embed/` for a host that manages its own toolbar.
Keep `index.js`, `worker.js`, and `third-party.txt` together. Load `style.css` in
a shadow root with a fresh container. Provide Archivo Variable and Recursive
Variable on the page and set `data-theme` on the container for an explicit theme.

Call `mount(container, { url, onSearch, onActions })` from the module with a copy
of the page URL. Replace the query when `onSearch` fires. Render the actions
from `onActions` with their labels and pressed states, and call `run()` from
the corresponding click handler. Call `destroy()` on the returned instance
when leaving the page to release the worker, animation and renderer.

The build solves and verifies both initial examples. The browser starts a
worker for scrambles, user input and guided solves.

## Development

```sh
bun run test
bun run typecheck
bun run lint
```

The [Bun tests](tests/cube.test.ts) build cube states directly from pieces, solve them and replay the results. They cover invalid states, all 24 Pocket Cube holding orientations, and custom 3×3 center colors. The [geometry tests](tests/layer.test.ts) check where every sticker lands for all 18 turns on each size.

<details>
<summary>Optional headless browser checks</summary>

Start the local demo. Set `PLAYWRIGHT_CORE_PATH` to an existing Playwright Core module with its matching headless browser already installed. Run the checks sequentially in an environment that permits headless browser launches.

```sh
bun tests/browser/entry.ts
bun tests/browser/playback.ts
bun tests/browser/guide.ts
```

The entry check exercises painting, pasting, solving and renderer fallback. The playback check measures the actual sticker angle against the highlight and progress bar in both directions. The guide check covers lesson checkpoints, mode switching and tablet full-screen controls. The default engine is Chromium. Set `CUBE_BROWSER=webkit` to use WebKit, or `CUBE_DEMO_URL` to check a different loopback address.

</details>

The build renders adapted [shadcn/ui controls](scripts/ui/) to static HTML. Notices for those components, Three.js and the bundled Archivo and Recursive fonts are included in `dist/third-party.txt`.
