import { addDomEvent } from "../dom/event";
import { createImageCanvas, shapeOf } from "../gl/image-canvas";

export interface ImageTunnelOptions {
  /** Its height is the scroll that crosses the tunnel. */
  readonly root: HTMLElement;
  /** Stays on the screen while the root scrolls. */
  readonly stage: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  /** One child per image. The first `img` of each is drawn. */
  readonly list: HTMLElement;
  /** The scroll has reached an image. */
  readonly onReach: (index: number) => void;
  /** The tunnel cannot be drawn, so the list has to be shown. */
  readonly onFail: VoidFunction;
}

export interface ImageTunnelHandle {
  /** Reads the images of the list again. */
  update(): void;
  /** Scrolls the page to an image. */
  goTo(index: number): void;
  destroy(): void;
}

// The unit is half the short side of the canvas, at a depth of 1.
const HALF = 0.85;
const APART = 0.6;
const READ_FROM = 2;
const NEAREST = 0.15;

const VERTEX = `#version 300 es
uniform mat3 tile;
uniform vec2 focal;
out vec2 at;
out float depth;
void main() {
  at = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1);
  vec3 place = tile * vec3(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 1.0);
  depth = place.z;
  gl_Position = vec4(place.xy * focal, 0.0, place.z);
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D image;
uniform float far;
in vec2 at;
in float depth;
out vec4 color;
void main() {
  float near = clamp((depth - ${NEAREST}) * 4.0, 0.0, 1.0);
  color = texture(image, at) * near * clamp((far - depth) / far * 1.5, 0.0, 1.0);
}`;

const SHAPE = "--sui-image-tunnel-shape";

export function createImageTunnel(options: ImageTunnelOptions): ImageTunnelHandle | undefined {
  const { root, stage, canvas, list, onReach, onFail } = options;

  // How far the scroll has gone, in images.
  const progress = (): number => {
    const track = root.getBoundingClientRect();
    const box = stage.getBoundingClientRect();
    const room = track.height - box.height;
    const share = room > 0 ? (box.top - track.top) / room : 0;
    return Math.min(Math.max(share, 0), 1) * Math.max(list.children.length - 1, 0);
  };

  const drawing = createImageCanvas({
    canvas,
    list,
    vertex: VERTEX,
    fragment: FRAGMENT,
    onTune: () => drawing?.paint(),
    onFail,
    draw({ gl, width, height, uniform, use }) {
      if (!drawing) return false;
      const short = Math.min(width, height);
      const [wall, roof] = [width / short, height / short];
      const at = progress();
      const far = drawing.read("--sui-image-tunnel-far") * APART + READ_FROM;
      gl.uniform2f(uniform("focal"), 1 / wall, 1 / roof);
      gl.uniform1f(uniform("far"), far);
      for (const [index, image] of drawing.images.entries()) {
        const item = list.children[index] as HTMLElement;
        const shape = shapeOf(image);
        const depth = (index - at) * APART + READ_FROM;
        if (!image || !shape || depth > far + HALF || depth < NEAREST - HALF) {
          item.style.removeProperty(SHAPE);
          continue;
        }
        const [across, up] = [shape[0] * HALF, shape[1] * HALF];
        // Clockwise from the left wall. The top of an image is up on a wall, and far away on the floor.
        const side = index % 4;
        const upright = side % 2 === 0;
        const sign = side === 0 || side === 3 ? -1 : 1;
        const middle = upright ? [sign * wall, 0, depth] : [0, sign * roof, depth];
        const right = upright ? [0, 0, -sign * across] : [across, 0, 0];
        const top = upright ? [0, up, 0] : [0, 0, -sign * up];
        use(image, (HALF * short) / (READ_FROM - HALF));
        gl.uniformMatrix3fv(uniform("tile"), false, [...right, ...top, ...middle]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        const corner = (x: number, y: number): string => {
          const [px, py, pz] = [0, 1, 2].map(
            (axis) =>
              (middle[axis] as number) + (right[axis] as number) * x + (top[axis] as number) * y,
          ) as [number, number, number];
          const scale = short / 2 / Math.max(pz, NEAREST);
          return `${(width / 2 + px * scale).toFixed(1)}px ${(height / 2 - py * scale).toFixed(1)}px`;
        };
        item.style.setProperty(
          SHAPE,
          `polygon(${[corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)].join()})`,
        );
      }
      return false;
    },
  });
  const view = root.ownerDocument.defaultView;
  if (!drawing || !view) return undefined;

  const follow = (): void => {
    drawing.paint();
    onReach(Math.round(progress()));
  };
  const resize = new view.ResizeObserver(follow);
  resize.observe(root);
  const stop = addDomEvent(root.ownerDocument, "scroll", follow, { capture: true, passive: true });

  return {
    update: () => drawing.update(),
    goTo(index) {
      const room = root.offsetHeight - stage.offsetHeight;
      const before = root.style.scrollMarginBlockStart;
      const share = index / Math.max(list.children.length - 1, 1);
      root.style.scrollMarginBlockStart = `${-share * room}px`;
      root.scrollIntoView({ block: "start", inline: "nearest" });
      root.style.scrollMarginBlockStart = before;
    },
    destroy() {
      stop();
      resize.disconnect();
      drawing.destroy();
      for (const item of list.children) (item as HTMLElement).style.removeProperty(SHAPE);
    },
  };
}
