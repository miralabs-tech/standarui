import { addDomEvent } from "../dom/event";
import { timeout } from "../dom/raf";
import { warn } from "../utils/invariant";

const RESTORE_MS = 2000;

export interface ImageFrame {
  readonly gl: WebGL2RenderingContext;
  /** The time of the frame, in ms. */
  readonly now: number;
  /** In CSS pixels. */
  readonly width: number;
  readonly height: number;
  uniform(name: string): WebGLUniformLocation | null;
  /** Makes an image the one the next draw shows. `side` is how long its longest side is on screen. */
  use(image: HTMLImageElement, side: number): void;
}

export interface ImageCanvasOptions {
  readonly canvas: HTMLCanvasElement;
  /** One child per image. The first `img` of each is drawn. */
  readonly list: HTMLElement;
  readonly vertex: string;
  readonly fragment: string;
  /** Draws one frame on a cleared canvas. `true` asks for another one. */
  readonly draw: (frame: ImageFrame) => boolean;
  /** A length, a number or a duration that the sheet declares has changed. */
  readonly onTune: VoidFunction;
  /** The images cannot be drawn, so the list has to be shown. */
  readonly onFail: VoidFunction;
}

export interface ImageCanvas {
  /** The images of the list. `null` stands for a child that has none. */
  readonly images: readonly (HTMLImageElement | null)[];
  /** The number a custom property holds, 0 when it holds none. */
  read(name: string): number;
  /** Reads the images of the list again. */
  update(): void;
  /** Asks for one frame. Nothing is drawn while the canvas is off screen. */
  paint(): void;
  destroy(): void;
}

/** The width and the height of an image, its longest side being 1. `undefined` until it is loaded. */
export function shapeOf(
  image: HTMLImageElement | null | undefined,
): readonly [number, number] | undefined {
  if (!image?.complete || image.naturalWidth === 0) return undefined;
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  return [image.naturalWidth / longest, image.naturalHeight / longest];
}

export function createImageCanvas(options: ImageCanvasOptions): ImageCanvas | undefined {
  const { canvas, list, onFail } = options;
  const view = canvas.ownerDocument.defaultView;
  const gl = canvas.getContext("webgl2", { depth: false });
  if (!view || !gl) return undefined;
  const style = view.getComputedStyle(canvas);
  const textures = new Map<HTMLImageElement, WebGLTexture>();
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  let program: WebGLProgram;
  let images: (HTMLImageElement | null)[] = [];
  let detail = 0;
  let width = 0;
  let height = 0;
  let visible = false;
  let frame = 0;
  let destroyed = false;
  let cancelRestore: VoidFunction | undefined;

  const setup = (): void => {
    textures.clear();
    uniforms.clear();
    program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, options.vertex],
      [gl.FRAGMENT_SHADER, options.fragment],
    ] as const) {
      const shader = gl.createShader(type) as WebGLShader;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  };

  const forget = (image: HTMLImageElement): void => {
    gl.deleteTexture(textures.get(image) ?? null);
    textures.delete(image);
  };
  const forgetAll = (): void => {
    for (const image of [...textures.keys()]) forget(image);
  };

  const textureOf = (image: HTMLImageElement): WebGLTexture => {
    const known = textures.get(image);
    if (known) return known;
    const { naturalWidth, naturalHeight } = image;
    const scale = Math.min(1, detail / Math.max(naturalWidth, naturalHeight));
    const copy = canvas.ownerDocument.createElement("canvas");
    copy.width = Math.max(1, Math.round(naturalWidth * scale));
    copy.height = Math.max(1, Math.round(naturalHeight * scale));
    copy.getContext("2d")?.drawImage(image, 0, 0, copy.width, copy.height);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, copy);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    textures.set(image, texture);
    return texture;
  };

  const fail = (image: HTMLImageElement): void => {
    warn(
      true,
      `WebGL cannot read ${image.currentSrc}: an image of another origin needs crossorigin="anonymous" and a server that allows it`,
    );
    onFail();
  };

  const refused = (image: HTMLImageElement): void => {
    if (!destroyed && images.includes(image) && image.hasAttribute("crossorigin")) fail(image);
  };

  const draw = (now: number): boolean => {
    if (width === 0 || height === 0 || gl.isContextLost()) return false;
    const ratio = view.devicePixelRatio;
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    let unread: HTMLImageElement | undefined;
    const more = options.draw({
      gl,
      now,
      width,
      height,
      uniform(name) {
        const known = uniforms.get(name);
        if (known !== undefined) return known;
        const found = gl.getUniformLocation(program, name);
        uniforms.set(name, found);
        return found;
      },
      use(image, side) {
        if (side * ratio > detail) {
          detail = 2 ** Math.ceil(Math.log2(side * ratio));
          forgetAll();
        }
        try {
          gl.bindTexture(gl.TEXTURE_2D, textureOf(image));
        } catch {
          unread ??= image;
        }
      },
    });
    if (unread === undefined) return more;
    fail(unread);
    return false;
  };

  const paint = (): void => {
    if (frame !== 0 || !visible) return;
    frame = view.requestAnimationFrame((now) => {
      frame = 0;
      if (draw(now)) paint();
    });
  };

  // A hidden page can lose its context until it is shown again.
  const awaitRestore = (): void => {
    cancelRestore = timeout(
      view,
      () => (canvas.ownerDocument.hidden ? awaitRestore() : onFail()),
      RESTORE_MS,
    );
  };
  const lost = (event: Event): void => {
    event.preventDefault();
    cancelRestore?.();
    awaitRestore();
  };
  const restored = (): void => {
    cancelRestore?.();
    setup();
    paint();
  };
  const resize = new view.ResizeObserver((entries) => {
    for (const entry of entries) ({ width, height } = entry.contentRect);
    // Setting the size of a canvas clears it: drawn in the same frame, it does not blink.
    if (draw(view.performance.now())) paint();
  });
  const intersection = new view.IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? false;
    paint();
  });

  setup();
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  resize.observe(canvas);
  intersection.observe(canvas);
  const disposers = [
    addDomEvent(canvas, "transitionend", options.onTune),
    addDomEvent(
      list,
      "load",
      (event) => {
        forget(event.target as HTMLImageElement);
        paint();
      },
      { capture: true },
    ),
    addDomEvent(list, "error", (event) => refused(event.target as HTMLImageElement), {
      capture: true,
    }),
  ];

  return {
    get images() {
      return images;
    },
    read: (name) => Number.parseFloat(style.getPropertyValue(name)) || 0,
    update() {
      images = Array.from(list.children, (item) => item.querySelector("img"));
      for (const image of [...textures.keys()]) if (!images.includes(image)) forget(image);
      for (const image of images) {
        // It may have failed before the listener was there. An image with no size can still decode.
        if (image?.complete && image.naturalWidth === 0 && image.currentSrc !== "") {
          image.decode().catch(() => refused(image));
        }
      }
      paint();
    },
    paint,
    destroy() {
      visible = false;
      destroyed = true;
      cancelRestore?.();
      view.cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      for (const dispose of disposers) dispose();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      forgetAll();
    },
  };
}
