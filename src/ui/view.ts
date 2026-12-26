import {
  Group,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  RingGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  CSS3DObject,
  CSS3DRenderer,
} from "three/addons/renderers/CSS3DRenderer.js";
import {
  type Face,
  faces,
  layout,
  type Move,
  normals,
  type Size,
} from "../cube/stickers";
import { layerTurn, turnProgress } from "./layer";
import { faceNames, palette } from "./palette";

const sideLength = 120;
const radians = Math.PI / 180;
const front = new Vector3(0, 0, 1);

function stickerGeometry() {
  const shape = new Shape();
  const edge = 0.455,
    flat = 0.38;
  shape.moveTo(-flat, -edge);
  shape.lineTo(flat, -edge);
  shape.quadraticCurveTo(edge, -edge, edge, -flat);
  shape.lineTo(edge, flat);
  shape.quadraticCurveTo(edge, edge, flat, edge);
  shape.lineTo(-flat, edge);
  shape.quadraticCurveTo(-edge, edge, -edge, flat);
  shape.lineTo(-edge, -flat);
  shape.quadraticCurveTo(-edge, -edge, -flat, -edge);
  return new ShapeGeometry(shape, 4);
}

function createRenderer(): WebGLRenderer | CSS3DRenderer {
  const canvas = document.createElement("canvas");
  const options = { alpha: true, antialias: true };
  try {
    const context = canvas.getContext("webgl2", options);
    if (context && context instanceof WebGL2RenderingContext) {
      const renderer = new WebGLRenderer({ canvas, context, ...options });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      return renderer;
    }
  } catch {
    // Blocked context creation and unsupported driver capabilities both use CSS 3D.
  }
  return new CSS3DRenderer();
}

/** One camera and cubie scene graph drive WebGL and the DOM fallback. */
export class CubeView {
  private scene = new Scene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 1, 1000);
  private cube = new Group();
  private layer = new Group();
  private renderer = createRenderer();
  private pieces = new Map<string, Group>();
  private paint: ((color: Face) => void)[] = [];
  private plastic = new MeshBasicMaterial({ color: 0x1d2422 });
  private bodyGeometry = new RoundedBoxGeometry(0.984, 0.984, 0.984, 2, 0.06);
  private stickerGeometry = stickerGeometry();
  private materials = new Map(
    faces.map((f) => [f, new MeshBasicMaterial({ color: palette[f].hex })]),
  );
  private size?: Size;
  private state = "";
  private pitch = 23;
  private yaw = -34;
  private frame = 0;
  private observer = new ResizeObserver(() => this.resize());
  private disposed = false;
  private finish?: () => void;

  private guiding = false;
  private labels = new Map<Face, HTMLSpanElement>();
  private markColors = "";
  private targetPiece?: Group;
  private stickerGroups = new Map<Group, number[]>();
  private mark: ((visible: boolean) => void)[] = [];
  private ring = new RingGeometry(0.13, 0.19, 32);
  private rim = new RingGeometry(0.1, 0.2, 32);
  private black = new MeshBasicMaterial({ color: 0x141414 });
  private white = new MeshBasicMaterial({ color: 0xffffff });

  constructor(private host: HTMLElement) {
    this.scene.add(this.cube);
    this.cube.add(this.layer);
    this.camera.position.z = 400;
    this.mountRenderer();
    for (const face of faces) {
      const label = document.createElement("span");
      label.className = "view-face";
      label.textContent =
        face === "D" ? "Bottom" : face === "U" ? "Top" : faceNames[face];
      label.hidden = true;
      host.append(label);
      this.labels.set(face, label);
    }
    if (this.renderer instanceof WebGLRenderer) {
      this.renderer.domElement.addEventListener(
        "webglcontextlost",
        () => {
          if (this.disposed || !(this.renderer instanceof WebGLRenderer))
            return;
          this.renderer.dispose();
          this.renderer.domElement.remove();
          this.renderer = new CSS3DRenderer();
          this.mountRenderer();
          if (this.size) this.build(this.size);
          this.applyColors();
          this.markTarget();
          this.resize();
        },
        { once: true },
      );
    }
    this.observer.observe(host);
    this.resize();
    this.orient();
    let pointer: { id: number; x: number; y: number } | undefined;
    host.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || (e.target as Element).closest("button")) return;
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      host.setPointerCapture(e.pointerId);
    });
    host.addEventListener("pointermove", (e) => {
      if (!pointer || pointer.id !== e.pointerId) return;
      this.yaw += (e.clientX - pointer.x) * 0.55;
      this.pitch += (e.clientY - pointer.y) * 0.55;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      this.orient();
    });
    host.addEventListener("lostpointercapture", () => {
      pointer = undefined;
    });
    host.addEventListener("keydown", (e) => {
      if (
        e.target !== host ||
        !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
      )
        return;
      e.preventDefault();
      if (e.key === "ArrowLeft") this.yaw -= 15;
      if (e.key === "ArrowRight") this.yaw += 15;
      if (e.key === "ArrowDown") this.pitch -= 15;
      if (e.key === "ArrowUp") this.pitch += 15;
      this.orient();
    });
  }
  dispose() {
    this.disposed = true;
    this.cancel();
    this.observer.disconnect();
    for (const resource of [
      this.bodyGeometry,
      this.stickerGeometry,
      this.ring,
      this.rim,
      this.plastic,
      this.black,
      this.white,
      ...this.materials.values(),
    ])
      resource.dispose();
    if (this.renderer instanceof WebGLRenderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    }
    this.renderer.domElement.remove();
  }
  private mountRenderer() {
    this.renderer.domElement.className = "cube-scene";
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    this.host.prepend(this.renderer.domElement);
  }
  private resize() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    const scale = Math.min(w / 245, h / 244);
    this.camera.left = -w / (2 * scale);
    this.camera.right = -this.camera.left;
    this.camera.top = h / (2 * scale);
    this.camera.bottom = -this.camera.top;
    this.camera.updateProjectionMatrix();
    this.render();
    this.labelFaces();
  }
  private render() {
    this.renderer.render(this.scene, this.camera);
  }
  private orient() {
    this.pitch = Math.max(-89, Math.min(89, this.pitch));
    this.cube.rotation.set(this.pitch * radians, this.yaw * radians, 0, "XYZ");
    this.render();
    this.labelFaces();
  }
  guide(enabled: boolean) {
    this.guiding = enabled;
    this.target("");
    this.reset();
  }
  private labelFaces() {
    for (const [face, label] of this.labels) {
      const normal = new Vector3(...normals[face]).applyQuaternion(
        this.cube.quaternion,
      );
      label.hidden = !this.guiding || normal.z < 0.23;
      if (label.hidden) continue;
      const at = normal.multiplyScalar(sideLength / 2).project(this.camera);
      label.style.left = `${50 + at.x * 50}%`;
      label.style.top = `${50 - at.y * 50}%`;
    }
  }
  seeBottom() {
    this.pitch = -58;
    this.yaw = this.size === 2 ? 145 : -25;
    this.orient();
  }
  seeTarget() {
    if (!this.targetPiece) return;
    const { x, y, z } = this.targetPiece.position;
    this.yaw = -Math.atan2(x, z) / radians;
    this.pitch = Math.atan2(y, Math.hypot(x, z)) / radians;
    this.orient();
  }
  target(colors: string) {
    if (this.markColors === colors) return;
    this.markColors = colors;
    this.markTarget();
    this.render();
  }
  private markTarget() {
    this.targetPiece = undefined;
    for (const [piece, indices] of this.stickerGroups) {
      const selected =
        this.markColors.length === indices.length &&
        indices.every((i) => this.markColors.includes(this.state[i]));
      if (selected) this.targetPiece = piece;
      for (const i of indices) this.mark[i](selected);
    }
  }
  reset() {
    this.pitch = 23;
    this.yaw = -34;
    this.orient();
  }
  cancel() {
    cancelAnimationFrame(this.frame);
    this.finish?.();
    this.finish = undefined;
    for (const piece of [...this.layer.children]) this.cube.add(piece);
    this.layer.rotation.set(0, 0, 0);
  }
  private applyColors() {
    this.paint.forEach((paint, i) => {
      paint(this.state[i] as Face);
    });
  }
  show(size: Size, state: string) {
    this.cancel();
    this.state = state;
    if (size !== this.size) this.build(size);
    this.applyColors();
    if (this.markColors) this.markTarget();
    this.render();
  }
  private build(size: Size) {
    this.cancel();
    this.size = size;
    for (const group of this.pieces.values()) {
      group.clear();
      group.removeFromParent();
    }
    this.pieces.clear();
    this.paint = [];
    this.mark = [];
    this.stickerGroups.clear();
    const unit = sideLength / size;
    const gl = this.renderer instanceof WebGLRenderer;
    for (const [i, { position, normal }] of layout(size).entries()) {
      const key = position.join(",");
      let piece = this.pieces.get(key);
      if (!piece) {
        piece = new Group();
        piece.position.fromArray(position).multiplyScalar(unit / 2);
        this.pieces.set(key, piece);
        this.stickerGroups.set(piece, []);
        this.cube.add(piece);
        if (gl) {
          const body = new Mesh(this.bodyGeometry, this.plastic);
          body.scale.setScalar(unit);
          piece.add(body);
        } else {
          // Give each cubie solid inside faces, visible midway through a turn.
          for (const f of faces) {
            const panel = document.createElement("div");
            panel.className = "plastic";
            panel.style.width = panel.style.height = `${unit * 0.984}px`;
            const surface = new CSS3DObject(panel);
            const axis = new Vector3(...normals[f]);
            surface.position.copy(axis).multiplyScalar(unit * 0.492);
            surface.quaternion.setFromUnitVectors(front, axis);
            piece.add(surface);
          }
        }
      }
      this.stickerGroups.get(piece)?.push(i);
      const axis = new Vector3(...normal);
      if (gl) {
        const sticker = new Mesh(this.stickerGeometry, this.materials.get("U"));
        sticker.position.copy(axis).multiplyScalar(unit * 0.494);
        sticker.quaternion.setFromUnitVectors(front, axis);
        sticker.scale.setScalar(unit);
        piece.add(sticker);
        const rim = new Mesh(this.rim, this.black);
        const ring = new Mesh(this.ring, this.white);
        rim.position.z = 0.001;
        ring.position.z = 0.001;
        rim.add(ring);
        sticker.add(rim);
        rim.visible = false;
        this.mark[i] = (visible) => {
          rim.visible = visible;
        };
        this.paint[i] = (color) => {
          const material = this.materials.get(color);
          if (material) sticker.material = material;
        };
      } else {
        const vinyl = document.createElement("div");
        vinyl.className = "vinyl";
        this.mark[i] = (visible) => vinyl.classList.toggle("marked", visible);
        vinyl.style.width = vinyl.style.height = `${unit * 0.91}px`;
        const surface = new CSS3DObject(vinyl);
        surface.position.copy(axis).multiplyScalar(unit * 0.494);
        surface.quaternion.setFromUnitVectors(front, axis);
        piece.add(surface);
        this.paint[i] = (color) => {
          vinyl.style.backgroundColor = palette[color].hex;
        };
      }
    }
  }
  async animate(move: Move, onProgress: (progress: number) => void) {
    this.cancel();
    const size = this.size ?? 3;
    const { axis, angle, includes } = layerTurn(move, size, sideLength / size);
    for (const piece of this.pieces.values()) {
      if (includes(piece.position)) this.layer.add(piece);
    }
    const duration = move.endsWith("2") ? 560 : 440;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    await new Promise<void>((resolve) => {
      this.finish = resolve;
      const tick = (now: number) => {
        const t = reducedMotion.matches
          ? 1
          : Math.min(1, Math.max(0, (now - start) / duration));
        const progress = turnProgress(t);
        this.layer.quaternion.setFromAxisAngle(axis, angle * progress);
        onProgress(progress);
        this.render();
        if (t < 1) this.frame = requestAnimationFrame(tick);
        else {
          this.finish = undefined;
          resolve();
        }
      };
      this.frame = requestAnimationFrame(tick);
    });
  }
}
