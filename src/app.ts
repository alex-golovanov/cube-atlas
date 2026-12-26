import type { Lesson } from "./cube/guide";
import {
  alternative,
  type GuideMethod,
  methods,
  validMethod,
} from "./cube/guide-methods";
import { colorFrame, decode } from "./cube/pieces";
import {
  type Face,
  faces,
  inverse,
  type Move,
  moves,
  replay,
  type Size,
  solved,
  turn,
  uniform,
} from "./cube/stickers";
import { enableFullscreen } from "./ui/fullscreen";
import { createMoveHighlight } from "./ui/move-highlight";
import { faceNames, palette } from "./ui/palette";
import { CubeView } from "./ui/view";
import { createSolverWorker } from "./worker-client";

declare const OPENING_CUBES: Record<Size, { stickers: string; moves: Move[] }>;

export type CubeHost = {
  url: URL;
  onSearch: (search: string) => void;
  onActions: (
    actions: {
      id: "size2" | "size3" | "notation" | "fullscreen";
      label: string;
      pressed?: boolean;
      run: () => void;
    }[],
  ) => void;
};

export function startCube(root: HTMLElement, host?: CubeHost) {
  const events = new AbortController();
  const { signal } = events;
  const url = new URL(host?.url.href ?? location.href);
  const moveHighlight = createMoveHighlight();
  function get<T extends HTMLElement = HTMLElement>(id: string) {
    const node = root.querySelector(`#${id}`);
    if (!node) throw new Error(`Missing element ${id}`);
    return node as T;
  }
  const button = (id: string) => get<HTMLButtonElement>(id);
  const pressed = (b: HTMLElement, value: boolean) =>
    b.setAttribute("aria-pressed", String(value));
  const view = new CubeView(get("viewport"));
  const examples = {
    2: OPENING_CUBES[2].stickers,
    3: OPENING_CUBES[3].stickers,
  };
  const drafts = { 2: solved(2), 3: solved(3) };
  const pendingColors: Partial<Record<Size, string>> = {};
  let size: Size = url.searchParams.get("size") === "2" ? 2 : 3;
  const selectedMethods: Record<Size, GuideMethod> = {
    2: "beginner",
    3: "beginner",
  };
  const requestedMethod = url.searchParams.get("method");
  if (validMethod(size, requestedMethod))
    selectedMethods[size] = requestedMethod;
  let editing = false,
    color: Face = "U";
  let initial = examples[size],
    current = initial,
    cursor = 0;
  let solution: Move[] | undefined;
  let working = false,
    generation = 0;
  let animating: -1 | 0 | 1 = 0;
  let queuedSteps = 0;
  let playing = false;
  let retrySolve = false;
  let playTimer: number | undefined;
  function stopPlayback() {
    playing = false;
    window.clearTimeout(playTimer);
    playTimer = undefined;
  }
  let worker: Worker | undefined;
  let learning = false;
  let guideOrigin = "";
  let lessons: Lesson[] | undefined;
  let stage = 0;
  let savedGuide:
    | {
        size: Size;
        method: GuideMethod;
        origin: string;
        lessons: Lesson[];
        stage: number;
        cursor: number;
      }
    | undefined;
  let savedSolver:
    | {
        initial: string;
        current: string;
        solution?: Move[];
        cursor: number;
        working: boolean;
        retry: boolean;
        status: string;
        error: boolean;
      }
    | undefined;
  const cells: HTMLElement[] = [];
  const swatches: HTMLButtonElement[] = [];

  function status(message: string, error = false) {
    get("status").textContent = message;
    get("status").dataset.error = String(error);
  }
  function cancel() {
    stopPlayback();
    queuedSteps = 0;
    retrySolve = false;
    generation++;
    if (working) {
      worker?.terminate();
      worker = undefined;
    }
    working = false;
    animating = 0;
    view.cancel();
  }
  function colorString(state: string) {
    return faces
      .map((_, i) =>
        [...state.slice(i * size * size, (i + 1) * size * size)]
          .map((s) => palette[s as Face].code)
          .join(""),
      )
      .join(" ");
  }

  let displayedNet = "";
  function makeNet() {
    displayedNet = "";
    const net = get("net");
    net.replaceChildren();
    net.style.setProperty("--size", String(size));
    cells.length = 0;
    for (const f of faces) {
      const group = document.createElement("div"),
        tiles = document.createElement("div"),
        label = document.createElement("span");
      group.className = `face face-${f}`;
      label.className = "face-label";
      label.textContent = `${f} · ${faceNames[f]}`;
      tiles.className = "tiles";
      for (let i = 0; i < size * size; i++) {
        const tile = document.createElement(editing ? "button" : "span");
        tile.className = "tile";
        const index = cells.length;
        if (tile instanceof HTMLButtonElement) {
          tile.type = "button";
          tile.onclick = () => {
            if (drafts[size][index] === color) return;
            changeDraft(
              drafts[size].slice(0, index) +
                color +
                drafts[size].slice(index + 1),
            );
          };
        }
        cells.push(tile);
        tiles.append(tile);
      }
      group.append(label, tiles);
      net.append(group);
    }
  }
  function drawStickers() {
    view.show(size, current);
    const source = editing ? drafts[size] : current;
    cells.forEach((cell, i) => {
      if (source[i] === displayedNet[i]) return;
      const s = palette[source[i] as Face],
        area = size * size,
        f = faces[Math.floor(i / area)];
      cell.style.backgroundColor = s.hex;
      const label = `${faceNames[f]} row ${Math.floor((i % area) / size) + 1} column ${(i % size) + 1}, ${s.name}`;
      cell.setAttribute("aria-label", label);
      cell.title = label;
    });
    displayedNet = source;
  }
  function makePalette() {
    for (const f of faces) {
      const b = document.createElement("button"),
        chip = document.createElement("span");
      b.type = "button";
      chip.className = "swatch";
      chip.style.background = palette[f].hex;
      b.append(chip, document.createTextNode(palette[f].name));
      b.onclick = () => {
        color = f;
        updatePalette();
      };
      swatches.push(b);
      get("palette").append(b);
    }
  }
  function updatePalette() {
    faces.forEach((f, i) => {
      const count = Array.from(drafts[size]).filter((v) => v === f).length;
      const label = swatches[i].lastChild;
      if (label) label.textContent = `${palette[f].name} ${count}`;
      pressed(swatches[i], color === f);
    });
  }
  function describe(move: Move) {
    const f = faceNames[move[0] as Face].toLowerCase();
    const amount = move.endsWith("2")
      ? "halfway around"
      : move.endsWith("'")
        ? "counterclockwise"
        : "clockwise";
    return `Turn the ${f} face ${amount}.`;
  }
  let renderedSequence: Move[] | undefined;
  const stepButtons: HTMLButtonElement[] = [];
  function updateSteps(active: number) {
    const steps = get("steps");
    if (renderedSequence !== solution) {
      renderedSequence = solution;
      stepButtons.length = 0;
      steps.replaceChildren();
      steps.scrollLeft = 0;
      for (const [i, move] of (solution ?? []).entries()) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "move-step";
        b.textContent = move.replace("'", "′");
        b.title = `Play move ${i + 1}`;
        b.setAttribute("aria-label", `Play move ${i + 1}, ${describe(move)}`);
        b.dataset.number = String(i + 1).padStart(2, "0");
        b.dataset.face = `${faceNames[move[0] as Face]} face`;
        b.dataset.direction = move.endsWith("2")
          ? "Half turn"
          : move.endsWith("'")
            ? "Counterclockwise"
            : "Clockwise";
        b.onclick = () => seek(i + 1);
        stepButtons.push(b);
        steps.append(b);
      }
    }
    stepButtons.forEach((b, i) => {
      b.classList.toggle("done", i < cursor);
      if (i === active && !b.hasAttribute("aria-current")) {
        b.setAttribute("aria-current", "step");
        if (learning && steps.scrollWidth > steps.clientWidth) {
          const bounds = steps.getBoundingClientRect();
          const move = b.getBoundingClientRect();
          if (move.right > bounds.right)
            steps.scrollLeft += move.right - bounds.right;
          else if (move.left < bounds.left)
            steps.scrollLeft += move.left - bounds.left;
        }
      } else if (i !== active && b.hasAttribute("aria-current"))
        b.removeAttribute("aria-current");
    });
  }
  function playback() {
    const total = solution?.length ?? 0;
    const backwards = animating === -1;
    const destination = cursor + animating;
    const cueIndex =
      animating === 1 || (learning && !animating)
        ? cursor
        : Math.max(0, cursor - 1);
    const cue = solution?.[cueIndex];
    const solvedHere = !animating && cursor === total;
    const move =
      cue && !solvedHere ? (backwards ? inverse(cue) : cue) : undefined;
    updateSteps(destination - 1);
    get("count").textContent = solution
      ? `${cursor} / ${total} moves`
      : working
        ? "Solving…"
        : "Cube setup";
    if (!animating)
      get("meter").style.setProperty(
        "--progress",
        String(total ? cursor / total : 0),
      );
    get("notation").textContent = move
      ? move.replace("'", "′")
      : solution
        ? "✓"
        : "—";
    let label = `Move ${cueIndex + 1}`;
    if (backwards) label = `Undo move ${cueIndex + 1}`;
    else if (!animating)
      label = cursor && !learning ? `${label} complete` : `Up next · ${label}`;
    get("move-number").textContent = move
      ? label
      : learning && lessons?.length
        ? "Checkpoint"
        : "Solution";
    let instruction = "Paint your stickers, then select Solve my cube.";
    if (working) instruction = "Finding and verifying the turns…";
    if (solution)
      instruction = total
        ? "Solved. All six faces are complete."
        : "Your cube is already solved.";
    if (retrySolve) instruction = "Try solving this cube again.";
    if (move) instruction = describe(move);
    if (learning && solvedHere && lessons?.length) {
      instruction = total
        ? "Stage complete. Check your cube."
        : "This stage is already complete.";
      if (stage === lessons.length - 1)
        instruction = "Solved. All six faces are complete.";
    }
    get("turn-name").textContent = instruction;
    const requested = destination + queuedSteps;
    button("prev").disabled = requested <= 0;
    const nextStage =
      learning &&
      !animating &&
      solution &&
      cursor === total &&
      lessons &&
      stage + 1 < lessons.length;
    button("next").disabled = requested >= total && !nextStage;
    const nextLabel = nextStage ? "Next stage" : "Next move";
    button("next").setAttribute("aria-label", nextLabel);
    button("next").title = nextLabel;
    const playLabel = retrySolve ? "Retry solve" : playing ? "Pause" : "Play";
    button("play").setAttribute("aria-label", playLabel);
    button("play").title = playLabel;
    if (root.querySelector("#icon-play")) {
      get("icon-play").hidden = retrySolve || playing;
      get("icon-pause").hidden = retrySolve || !playing;
      get("icon-retry").hidden = !retrySolve;
    } else {
      button("play").textContent = playLabel;
    }
    button("play").disabled = !retrySolve && !playing && destination >= total;
    button("solve").disabled = working;
    if (learning) {
      const lesson = lessons?.[stage];
      if (lesson) {
        const position = animating < 0 ? cursor - 1 : cursor;
        const index = lesson.hints.findLastIndex((h) => h.from <= position);
        const hint = lesson.hints[index];
        const target = solvedHere ? "" : (hint?.colors?.join("") ?? "");
        view.target(target);
        get("piece-view").hidden = !target;
        button("piece-view").disabled = Boolean(animating);
        const pattern =
          hint && !solvedHere
            ? lesson.moves
                .slice(hint.from, lesson.hints[index + 1]?.from)
                .join(" ")
                .replaceAll("'", "′")
            : "";
        if (get("lesson-pattern").textContent !== pattern)
          get("lesson-pattern").textContent = pattern;
        const hintText = solvedHere
          ? lesson.check
          : (hint?.text ?? lesson.method);
        if (get("lesson-hint").textContent !== hintText)
          get("lesson-hint").textContent = hintText;
        const label = solvedHere ? "Check your cube" : "Look for";
        if (get("lesson-focus-label").textContent !== label)
          get("lesson-focus-label").textContent = label;
        get("lesson-check").hidden = solvedHere;
      }
    }
  }
  function seek(index: number) {
    if (!solution) return;
    const resetPose = animating !== 0 || cursor !== index - 1;
    cancel();
    if (resetPose) {
      cursor = index - 1;
      current = replay(size, initial, solution.slice(0, cursor));
      drawStickers();
    }
    void advance(1);
  }
  async function advance(direction: 1 | -1) {
    if (
      !solution ||
      animating ||
      cursor + direction < 0 ||
      cursor + direction > solution.length
    )
      return;
    const stamp = generation,
      move = direction === 1 ? solution[cursor] : inverse(solution[cursor - 1]);
    animating = direction;
    playback();
    const paintMarker = moveHighlight(stepButtons[cursor + direction - 1]);
    const meter = get("meter");
    const total = solution.length;
    function paintProgress(progress: number) {
      paintMarker(progress);
      meter.style.setProperty(
        "--progress",
        String((cursor + direction * progress) / total),
      );
    }
    paintProgress(0);
    await view.animate(move, paintProgress);
    if (stamp !== generation) return;
    // A renderer fallback can end the turn early; settle on the same position.
    paintProgress(1);
    current = turn(size, current, move);
    cursor += direction;
    animating = 0;
    drawStickers();
    if (queuedSteps) {
      const queuedDirection = queuedSteps > 0 ? 1 : -1;
      queuedSteps -= queuedDirection;
      void advance(queuedDirection);
      return;
    }
    if (playing && cursor < solution.length)
      playTimer = window.setTimeout(() => {
        void advance(1);
      }, 850);
    else stopPlayback();
    playback();
  }
  function validate() {
    try {
      decode(size, initial);
      status("Sticker arrangement is valid.");
      return true;
    } catch (error) {
      status(
        error instanceof Error ? error.message : "Check the entered colors.",
        true,
      );
      return false;
    }
  }
  function showDraft() {
    cancel();
    solution = undefined;
    cursor = 0;
    const value = drafts[size];
    initial = value;
    current = value;
    get<HTMLTextAreaElement>("colors").value =
      pendingColors[size] ?? colorString(value);
    updatePalette();
    drawStickers();
    playback();
    if (pendingColors[size] === undefined) validate();
    else status("Apply the pasted colors or select Solve my cube.");
  }
  function changeDraft(value: string) {
    delete pendingColors[size];
    drafts[size] = value;
    showDraft();
  }
  function findSolution(follow = false) {
    cancel();
    initial = learning ? guideOrigin : editing ? drafts[size] : examples[size];
    current = initial;
    solution = undefined;
    cursor = 0;
    drawStickers();
    playback();
    if (!validate()) return;
    function solvedMoves(result: Move[]) {
      working = false;
      solution = result;
      status("Solution verified against all six faces.");
      playback();
      if (follow && matchMedia("(max-width: 760px)").matches) {
        const cue = root.querySelector<HTMLElement>("#cue");
        cue?.focus({ preventScroll: true });
        cue?.scrollIntoView({ block: "center" });
      }
    }
    const opening = OPENING_CUBES[size];
    if (!learning && !editing && initial === opening.stickers) {
      solvedMoves(opening.moves);
      return;
    }
    working = true;
    status("Solving from the entered stickers…");
    playback();
    const stamp = generation;
    function failed(reason: string) {
      if (generation !== stamp) return;
      working = false;
      worker?.terminate();
      worker = undefined;
      retrySolve = true;
      status(reason, true);
      if (learning) get("lesson-title").textContent = reason;
      playback();
    }
    try {
      worker ??= createSolverWorker();
      worker.onerror = () =>
        failed("The solver could not start. Try solving again.");
      worker.onmessage = ({
        data,
      }: MessageEvent<{
        moves?: Move[];
        lessons?: Lesson[];
        error?: string;
      }>) => {
        if (stamp !== generation) return;
        if (learning && data.lessons) {
          working = false;
          startLessons(data.lessons);
          return;
        }
        if (!data.moves) {
          failed(data.error ?? "The solver could not finish.");
          return;
        }
        solvedMoves(data.moves);
      };
      worker.postMessage({
        size,
        stickers: initial,
        guide: learning,
        method: selectedMethods[size],
      });
    } catch {
      failed("The solver could not start. Try solving again.");
    }
  }
  function showMode() {
    pressed(button("solver-mode"), !learning);
    pressed(button("learn-mode"), learning);
    get("orientation").hidden = !learning;
    get("guide-methods").hidden = !learning;
    if (!learning) get("stage-nav").hidden = true;
    view.guide(learning);
    get("solver-actions").hidden = learning;
    get("setup").hidden = learning;
    get("lesson-panel").hidden = !learning;
    root.toggleAttribute("data-learning", learning);
    const heading = root.querySelector(".mast h1");
    if (heading) heading.textContent = learning ? "Cube guide" : "Cube solver";
  }
  function openStage(index: number, position = 0) {
    if (!lessons) return;
    cancel();
    stage = index;
    const lesson = lessons[index];
    initial = lesson?.start ?? guideOrigin;
    solution = lesson?.moves ?? [];
    cursor = position;
    current = replay(size, initial, solution.slice(0, cursor));
    get("stage-number").textContent = lesson
      ? `Stage ${index + 1} of ${lessons.length}`
      : "";
    for (const [i, control] of get("stage-list")
      .querySelectorAll("button")
      .entries()) {
      if (i === index) control.setAttribute("aria-current", "step");
      else control.removeAttribute("aria-current");
    }
    get("lesson-title").textContent = lesson
      ? lesson.title
      : "Your cube is already solved.";
    get("lesson-method").textContent =
      lesson?.method ?? "Start a practice cube to learn the stages.";
    get("lesson-check-text").textContent = lesson?.check ?? "";
    get("lesson-check").hidden = !lesson;
    get<HTMLDetailsElement>("lesson-check").open = false;
    get("lesson-focus").hidden = !lesson;
    button("practice-example").hidden = Boolean(lesson);
    button("lesson-back").disabled = index === 0;
    button("lesson-next").disabled = index + 1 >= lessons.length;
    drawStickers();
    playback();
    moveHighlight(stepButtons[position - 1])(1);
  }
  function startLessons(
    plan: Lesson[],
    index = Math.max(
      0,
      plan.findIndex((l) => l.moves.length),
    ),
    position = 0,
  ) {
    lessons = plan;
    get("stage-list").replaceChildren(
      ...plan.map((lesson, i) => {
        const item = document.createElement("li");
        const control = document.createElement("button");
        control.type = "button";
        control.textContent = lesson.title;
        control.onclick = () => {
          openStage(i);
          get<HTMLDialogElement>("stage-dialog").close();
        };
        item.append(control);
        return item;
      }),
    );
    button("stage-open").disabled = !plan.length;
    get("stage-nav").hidden = !plan.length;
    openStage(index, position);
  }
  function beginGuide() {
    if (learning) return;
    if (editing && pendingColors[size] !== undefined && !applyColors()) return;
    try {
      decode(size, current);
    } catch (error) {
      status(
        error instanceof Error
          ? error.message
          : "Check the stickers before starting the guide.",
        true,
      );
      get("status").scrollIntoView({ block: "nearest" });
      return;
    }
    savedSolver = {
      initial,
      current,
      solution,
      cursor,
      working,
      retry: retrySolve,
      status: get("status").textContent ?? "",
      error: get("status").dataset.error === "true",
    };
    cancel();
    guideOrigin = current;
    learning = true;
    showMode();
    loadMethod(true);
  }
  function loadMethod(resume = false) {
    const method = selectedMethods[size];
    const info = methods[method];
    get("method-summary").textContent = `${info.name} · ${info.summary}`;
    button("method-alternative").textContent = methods[alternative(size)].name;
    pressed(button("method-beginner"), method === "beginner");
    pressed(button("method-alternative"), method !== "beginner");
    view.target("");
    const frame = colorFrame(size, guideOrigin);
    const name = (i: number) => palette[frame[i]].name.toLowerCase();
    get("hold-cube").textContent =
      size === 3
        ? `Hold the ${name(2)} center toward you and the ${name(0)} center on top. The ${name(3)} center faces the table.`
        : `At the start, hold the ${name(3)}, ${name(5)} and ${name(4)} corner at the back left. Its ${name(3)} sticker faces the table, ${name(5)} faces away and ${name(4)} faces left.`;
    button("piece-view").hidden = true;
    if (
      resume &&
      savedGuide?.size === size &&
      savedGuide.origin === guideOrigin &&
      savedGuide.method === method
    ) {
      startLessons(savedGuide.lessons, savedGuide.stage, savedGuide.cursor);
      return;
    }
    lessons = undefined;
    button("practice-example").hidden = true;
    get("lesson-title").textContent = "Preparing your guide…";
    get("lesson-method").textContent = "";
    get("lesson-check").hidden = true;
    get("lesson-focus").hidden = true;
    get("stage-nav").hidden = uniform(size, guideOrigin);
    button("stage-open").disabled = true;
    get("stage-number").textContent = "";
    get("stage-list").replaceChildren();
    button("lesson-back").disabled = button("lesson-next").disabled = true;
    findSolution();
  }
  function leaveGuide() {
    if (!learning || !savedSolver) return;
    if (lessons)
      savedGuide = {
        size,
        method: selectedMethods[size],
        origin: guideOrigin,
        lessons,
        stage,
        cursor,
      };
    cancel();
    learning = false;
    showMode();
    ({ initial, current, solution, cursor } = savedSolver);
    retrySolve = savedSolver.retry;
    status(savedSolver.status, savedSolver.error);
    if (savedSolver.working) findSolution();
    else {
      drawStickers();
      playback();
      moveHighlight(stepButtons[cursor - 1])(1);
    }
  }
  function load() {
    cancel();
    view.reset();
    for (const [id, active] of [
      ["size3", size === 3],
      ["size2", size === 2],
      ["mode-edit", editing],
      ["mode-example", !editing],
    ] as const)
      pressed(button(id), active);
    root.dataset.size = String(size);
    get("source-name").textContent = editing ? "My cube" : "Example";
    get("model-name").textContent =
      size === 2 ? "Pocket cube" : "Standard cube";
    get("pose").textContent =
      "Look straight at each face and read its rows from left to right. Keep Up above each side face. On Up, Back is the top edge. On Down, Front is the top edge.";
    get("example-controls").hidden = editing;
    get("edit-controls").hidden = !editing;
    get("entry-tools").hidden = !editing;
    const paintTools = root.querySelector<HTMLElement>("#paint-tools");
    if (paintTools) {
      paintTools.hidden = !editing;
      (editing ? paintTools : get("setup")).append(get("status"));
    }
    makeNet();
    if (editing) showDraft();
    else findSolution();
  }
  function applyColors() {
    const value = get<HTMLTextAreaElement>("colors")
      .value.toUpperCase()
      .replace(/\s/g, "");
    if (value.length !== size * size * 6 || /[^WRGYOB]/.test(value)) {
      status(
        `Paste exactly ${size * size * 6} color letters using W R G Y O B.`,
        true,
      );
      return false;
    }
    changeDraft(Array.from(value, (c) => faces["WRGYOB".indexOf(c)]).join(""));
    return true;
  }

  function step(direction: 1 | -1) {
    stopPlayback();
    if (animating) {
      queuedSteps += direction;
      playback();
    } else void advance(direction);
  }
  button("next").onclick = () => {
    if (
      learning &&
      !animating &&
      cursor === solution?.length &&
      lessons &&
      stage + 1 < lessons.length
    )
      openStage(stage + 1);
    else step(1);
  };
  button("prev").onclick = () => step(-1);
  button("play").onclick = () => {
    if (retrySolve) {
      findSolution();
      return;
    }
    if (playing) {
      stopPlayback();
      playback();
      return;
    }
    if (!solution || cursor + animating >= solution.length) return;
    queuedSteps = 0;
    playing = true;
    if (animating) playback();
    else void advance(1);
  };
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden && (playing || queuedSteps)) {
        stopPlayback();
        queuedSteps = 0;
        playback();
      }
    },
    { signal },
  );
  button("reset-view").onclick = () => view.reset();
  button("solve").onclick = () => {
    if (pendingColors[size] !== undefined && !applyColors()) return;
    findSolution(true);
  };
  const colors = get<HTMLTextAreaElement>("colors");
  colors.addEventListener("input", () => {
    pendingColors[size] = colors.value;
    showDraft();
  });
  button("apply").onclick = applyColors;
  button("new-example").onclick = () => {
    let state: string;
    do {
      const scramble = Array.from(
        { length: size === 2 ? 10 : 20 },
        () => moves[Math.floor(Math.random() * moves.length)],
      );
      state = replay(size, solved(size), scramble);
    } while (state === examples[size] || uniform(size, state));
    examples[size] = state;
    if (editing) {
      editing = false;
      load();
    } else findSolution();
  };
  function changeSize(n: Size) {
    if (size === n || signal.aborted) return;
    const wasLearning = learning;
    if (wasLearning) leaveGuide();
    size = n;
    load();
    if (wasLearning) beginGuide();
    syncLocation();
    publishActions();
  }
  for (const n of [2, 3] as const)
    button(`size${n}`).onclick = () => changeSize(n);
  button("mode-edit").onclick = () => {
    if (!editing) {
      editing = true;
      load();
    }
  };
  button("mode-example").onclick = () => {
    if (editing) {
      editing = false;
      load();
    }
  };
  button("configure").onclick = () => {
    button("mode-edit").click();
    get("setup").scrollIntoView({ block: "nearest" });
    button("mode-edit").focus({ preventScroll: true });
  };
  function showNotation() {
    if (!signal.aborted) get<HTMLDialogElement>("guide").showModal();
  }
  button("guide-open").onclick = showNotation;
  button("guide-close").onclick = () => get<HTMLDialogElement>("guide").close();
  for (const group of root.querySelectorAll<HTMLElement>(".segments")) {
    group.addEventListener("keydown", (event) => {
      if (!(event.target instanceof HTMLButtonElement)) return;
      const items = Array.from(
        group.querySelectorAll<HTMLButtonElement>("button:enabled"),
      );
      const index = items.indexOf(event.target);
      let next: number;
      switch (event.key) {
        case "ArrowRight":
          next = (index + 1) % items.length;
          break;
        case "ArrowLeft":
          next = (index + items.length - 1) % items.length;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = items.length - 1;
          break;
        default:
          return;
      }
      event.preventDefault();
      items[next].focus();
      items[next].click();
    });
  }
  let expanded = false;
  let toggleFullscreen: (() => void) | undefined;
  function publishActions() {
    if (!host || !toggleFullscreen || signal.aborted) return;
    host.onActions([
      {
        id: "size3",
        label: "3×3",
        pressed: size === 3,
        run: () => changeSize(3),
      },
      {
        id: "size2",
        label: "2×2",
        pressed: size === 2,
        run: () => changeSize(2),
      },
      { id: "notation", label: "Notation", run: showNotation },
      {
        id: "fullscreen",
        label: expanded ? "Exit full screen" : "Full screen",
        pressed: expanded,
        run: toggleFullscreen,
      },
    ]);
  }
  function destroy() {
    if (signal.aborted) return;
    events.abort();
    cancel();
    worker?.terminate();
    worker = undefined;
    for (const dialog of root.querySelectorAll<HTMLDialogElement>(
      "dialog[open]",
    ))
      dialog.close();
    view.dispose();
    if (host) root.replaceChildren();
  }
  try {
    makePalette();
    load();
    if (root.querySelector<HTMLElement>("#learn-mode")) {
      button("front-view").onclick = () => view.reset();
      button("bottom-view").onclick = () => view.seeBottom();
      button("piece-view").onclick = () => view.seeTarget();
      for (const id of ["method-beginner", "method-alternative"]) {
        button(id).onclick = () => {
          const method =
            id === "method-beginner" ? "beginner" : alternative(size);
          if (method === selectedMethods[size]) return;
          selectedMethods[size] = method;
          loadMethod();
          syncLocation();
        };
      }
      button("learn-mode").onclick = () => {
        beginGuide();
        syncLocation();
      };
      button("solver-mode").onclick = () => {
        leaveGuide();
        syncLocation();
      };
      button("practice-example").onclick = () => {
        leaveGuide();
        button("new-example").click();
        beginGuide();
      };
      const stageDialog = get<HTMLDialogElement>("stage-dialog");
      button("stage-open").onclick = () => {
        stopPlayback();
        playback();
        stageDialog.showModal();
        stageDialog.querySelector<HTMLButtonElement>("[aria-current]")?.focus();
      };
      button("stage-close").onclick = () => stageDialog.close();
      button("lesson-back").onclick = () => openStage(stage - 1);
      button("lesson-next").onclick = () => openStage(stage + 1);
      toggleFullscreen = enableFullscreen(
        root,
        button("fullscreen"),
        get("screen-notice"),
        signal,
        (active) => {
          expanded = active;
          publishActions();
        },
      );
      publishActions();
      if (url.searchParams.get("mode") === "guide") beginGuide();
    }

    return { destroy };
  } catch (error) {
    destroy();
    throw error;
  }

  function syncLocation() {
    if (size === 2) url.searchParams.set("size", "2");
    else url.searchParams.delete("size");
    if (learning) url.searchParams.set("mode", "guide");
    else url.searchParams.delete("mode");
    if (learning && selectedMethods[size] !== "beginner")
      url.searchParams.set("method", selectedMethods[size]);
    else url.searchParams.delete("method");
    if (host) host.onSearch(url.search);
    else history.replaceState(history.state, "", url);
  }
}
