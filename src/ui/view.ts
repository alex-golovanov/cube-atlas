import {
  Group,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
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
import { palette } from "./palette";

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
  private finish?: () => void;

  constructor(private host: HTMLElement) {
    this.scene.add(this.cube);
    this.cube.add(this.layer);
    this.camera.position.z = 400;
    this.mountRenderer();
    if (this.renderer instanceof WebGLRenderer) {
      this.renderer.domElement.addEventListener(
        "webglcontextlost",
        () => {
          if (!(this.renderer instanceof WebGLRenderer)) return;
          this.renderer.dispose();
          this.renderer.domElement.remove();
          this.renderer = new CSS3DRenderer();
          this.mountRenderer();
          if (this.size) this.build(this.size);
          this.applyColors();
          this.resize();
        },
        { once: true },
      );
    }
    new ResizeObserver(() => this.resize()).observe(host);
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
  }
  private render() {
    this.renderer.render(this.scene, this.camera);
  }
  private orient() {
    this.pitch = Math.max(-89, Math.min(89, this.pitch));
    this.cube.rotation.set(this.pitch * radians, this.yaw * radians, 0, "XYZ");
    this.render();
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
    const unit = sideLength / size;
    const gl = this.renderer instanceof WebGLRenderer;
    for (const [i, { position, normal }] of layout(size).entries()) {
      const key = position.join(",");
      let piece = this.pieces.get(key);
      if (!piece) {
        piece = new Group();
        piece.position.fromArray(position).multiplyScalar(unit / 2);
        this.pieces.set(key, piece);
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
      const axis = new Vector3(...normal);
      if (gl) {
        const sticker = new Mesh(this.stickerGeometry, this.materials.get("U"));
        sticker.position.copy(axis).multiplyScalar(unit * 0.494);
        sticker.quaternion.setFromUnitVectors(front, axis);
        sticker.scale.setScalar(unit);
        piece.add(sticker);
        this.paint[i] = (color) => {
          const material = this.materials.get(color);
          if (material) sticker.material = material;
        };
      } else {
        const vinyl = document.createElement("div");
        vinyl.className = "vinyl";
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
