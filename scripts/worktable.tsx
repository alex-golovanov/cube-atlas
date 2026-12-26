import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "./ui/button";
import { ButtonGroup, SegmentedControl } from "./ui/button-group";
import { Textarea } from "./ui/textarea";

const paths = {
  previous: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  play: "M7 4.5 20 12 7 19.5z",
  pause: "M8 5v14m8-14v14",
  arrowLeft: "M20 12H4m7-7-7 7 7 7",
  arrowRight: "M4 12h16m-7-7 7 7-7 7",
  reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  edit: "M3 15v6h6l12-12-6-6zM12 6l6 6",
  shuffle:
    "M3 6h3c6 0 6 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3-1 4-3m4-6c1-2 2-3 5-3h2m-4-4 4 4-4 4",
  book: "M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3zM12 6v15",
  close: "M5 5l14 14m0-14L5 19",
  orbit: "M3 14c1-5 13-9 17-6s-1 7-6 9M6 17c0-3 1-4 3-6M3 14l1 5 5-2",
  expand: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

function Masthead() {
  return (
    <>
      <header className="mast">
        <div className="title">
          <svg
            className="mark"
            aria-hidden="true"
            viewBox="0 0 36 36"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          >
            <path d="m18 2 14 8v16l-14 8-14-8V10zM4 10l14 8 14-8M18 18v16M11 6l14 8v8M11 14v16M4 18l14 8 14-8" />
          </svg>
          <h1>Cube solver</h1>
        </div>
        <div className="mast-tools">
          <SegmentedControl label="Cube size">
            <Button variant="toggle" id="size3" aria-label="3×3 Standard cube">
              3×3
            </Button>
            <Button variant="toggle" id="size2" aria-label="2×2 Pocket Cube">
              2×2
            </Button>
          </SegmentedControl>
          <Button
            id="guide-open"
            variant="ghost"
            aria-label="Move notation"
            title="Move notation"
          >
            <Icon name="book" />
            <span>Notation</span>
          </Button>
          <Button
            id="fullscreen"
            variant="ghost"
            aria-label="Full screen"
            title="Full screen"
          >
            <Icon name="expand" />
            <span>Full screen</span>
          </Button>
        </div>
      </header>
      <div className="toolbar">
        <SegmentedControl label="Player mode">
          <Button variant="toggle" id="solver-mode" aria-pressed="true">
            Solver
          </Button>
          <Button variant="toggle" id="learn-mode" aria-pressed="false">
            Guide
          </Button>
        </SegmentedControl>
        <div id="guide-methods" hidden>
          <span>Method</span>
          <SegmentedControl label="Teaching method">
            <Button variant="toggle" id="method-beginner" aria-pressed="true">
              Beginner
            </Button>
            <Button
              variant="toggle"
              id="method-alternative"
              aria-pressed="false"
            >
              CFOP
            </Button>
          </SegmentedControl>
        </div>
        <div id="solver-actions">
          <span className="source" id="source-name">
            Example
          </span>
          <Button id="new-example" variant="ghost">
            <Icon name="shuffle" />
            Scramble
          </Button>
          <Button id="configure" variant="outline">
            <Icon name="edit" />
            Enter cube
          </Button>
        </div>
      </div>
      <nav id="stage-nav" aria-label="Stage navigation" hidden>
        <Button id="stage-open" variant="outline" aria-haspopup="dialog">
          Stages
        </Button>
        <Button id="lesson-back" variant="ghost" disabled>
          <Icon name="arrowLeft" />
          Previous stage
        </Button>
        <Button id="lesson-next" variant="ghost" disabled>
          Next stage
          <Icon name="arrowRight" />
        </Button>
      </nav>
      <p className="screen-notice" id="screen-notice" role="status" hidden>
        Expanded to the available browser area.
      </p>
    </>
  );
}

function Playback() {
  return (
    <section className="work-left" aria-label="Cube and move playback">
      <div
        id="viewport"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: The focused cube view handles keyboard camera rotation.
        tabIndex={0}
        role="application"
        aria-label="3D cube. Drag or use arrow keys to rotate."
      >
        <div className="stage-head">
          <span id="model-name"></span>
          <Button
            id="reset-view"
            variant="outline"
            size="icon"
            aria-label="Reset camera"
            title="Reset camera"
          >
            <Icon name="reset" />
          </Button>
        </div>
        <span className="hint">
          <Icon name="orbit" />
          Drag to rotate
        </span>
      </div>
      <div className="transport">
        <ButtonGroup className="buttons" aria-label="Move playback">
          <Button
            id="prev"
            variant="outline"
            aria-label="Previous move"
            title="Previous move"
            disabled
          >
            <Icon name="previous" />
          </Button>
          <Button id="play" aria-label="Play" title="Play" disabled>
            <span id="icon-play">
              <Icon name="play" />
            </span>
            <span id="icon-pause" hidden>
              <Icon name="pause" />
            </span>
            <span id="icon-retry" hidden>
              <Icon name="reset" />
            </span>
          </Button>
          <Button
            id="next"
            variant="outline"
            aria-label="Next move"
            title="Next move"
            disabled
          >
            <Icon name="next" />
          </Button>
        </ButtonGroup>
        <span className="count mono" id="count"></span>
      </div>
      <section className="sequence">
        <h3>
          Move sequence
          <span className="meter" id="meter" aria-hidden="true"></span>
        </h3>
        <fieldset id="steps" aria-label="Jump to a move"></fieldset>
      </section>
      <div id="orientation" hidden>
        <div className="orientation-tools">
          <Button variant="outline" id="front-view">
            Front view
          </Button>
          <Button variant="outline" id="bottom-view">
            See bottom
          </Button>
          <Button variant="outline" id="piece-view" hidden>
            Find marked piece
          </Button>
        </div>
      </div>
      <div className="cue" id="cue" tabIndex={-1}>
        <span className="notation" id="notation" aria-hidden="true"></span>
        <div className="cue-text" aria-live="polite" aria-atomic="true">
          <span id="move-number" className="meta"></span>
          <h2 id="turn-name">Finding the solution…</h2>
        </div>
      </div>
    </section>
  );
}

function Setup() {
  return (
    <aside id="setup" aria-labelledby="setup-title">
      <header>
        <h2 id="setup-title">Cube setup</h2>
      </header>
      <ButtonGroup className="tabs" aria-label="State source">
        <Button id="mode-example" variant="toggle">
          Example
        </Button>
        <Button id="mode-edit" variant="toggle">
          My cube
        </Button>
      </ButtonGroup>
      <div id="edit-controls" hidden>
        <details>
          <summary>How to orient each face</summary>
          <p id="pose"></p>
        </details>
        <p>Pick a color, then paint its stickers.</p>
      </div>
      <div id="paint-tools" hidden>
        <fieldset id="palette" aria-label="Sticker color"></fieldset>
      </div>
      <div id="example-controls">
        <p>Compare the six faces with the 3D view.</p>
      </div>
      <div className="net-box">
        <fieldset id="net" aria-label="Unfolded cube"></fieldset>
      </div>
      <div id="entry-tools" hidden>
        <details>
          <summary>Paste face colors</summary>
          <label htmlFor="colors">
            Use W R G Y O B. Read each face by rows, in U R F D L B order.
          </label>
          <Textarea
            id="colors"
            rows={3}
            spellCheck={false}
            autoCapitalize="characters"
          />
          <Button id="apply" variant="outline">
            Apply colors
          </Button>
        </details>
        <Button id="solve">Solve my cube</Button>
      </div>
      <output id="status" aria-live="polite"></output>
    </aside>
  );
}

function MoveGuide() {
  return (
    <dialog id="guide" aria-labelledby="guide-title">
      <header>
        <h2 id="guide-title">Move notation</h2>
        <Button id="guide-close" variant="ghost">
          <Icon name="close" />
          Close
        </Button>
      </header>
      <p>
        Keep the original up and front faces as your reference. Imagine looking
        straight at the face you are turning.
      </p>
      <dl>
        <dt>U · D</dt>
        <dd>Up and down</dd>
        <dt>R · L</dt>
        <dd>Right and left</dd>
        <dt>F · B</dt>
        <dd>Front and back</dd>
        <dt>R</dt>
        <dd>Right face clockwise, 90°</dd>
        <dt>R′</dt>
        <dd>Right face counterclockwise, 90°</dd>
        <dt>R2</dt>
        <dd>Right face halfway around, 180°</dd>
      </dl>
    </dialog>
  );
}

function LessonPanel() {
  return (
    <aside id="lesson-panel" aria-label="Solving guide" hidden>
      <p id="method-summary" />
      <p className="meta" id="stage-number" />
      <h2 id="lesson-title">Preparing your guide…</h2>
      <p id="lesson-method" />
      <p id="hold-cube" />
      <Button id="practice-example" variant="outline" hidden>
        Start a practice cube
      </Button>
      <div className="lesson-focus" id="lesson-focus" aria-live="polite">
        <strong id="lesson-focus-label">Look for</strong>
        <p id="lesson-hint" />
        <p id="lesson-pattern" className="mono" />
      </div>
      <details id="lesson-check">
        <summary>What should I see?</summary>
        <p id="lesson-check-text" />
      </details>
    </aside>
  );
}

export function worktableMarkup(embedded = false) {
  const Container = embedded ? "div" : "main";
  return renderToStaticMarkup(
    <>
      <Container className="shell worktable">
        <Masthead />
        <div className="work-grid">
          <Playback />
          <Setup />
          <LessonPanel />
        </div>
      </Container>
      <MoveGuide />
      <dialog id="stage-dialog" aria-labelledby="stage-dialog-title">
        <header>
          <h2 id="stage-dialog-title">Lesson stages</h2>
          <Button id="stage-close" variant="ghost">
            Close
          </Button>
        </header>
        <ol id="stage-list" />
      </dialog>
    </>,
  );
}
