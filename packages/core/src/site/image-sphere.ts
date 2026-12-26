import { addDomEvent } from "../dom/event";
import { controlThreshold, type DragAxisEvent, trackDragAxis } from "../interaction/drag-axis";
import { warn } from "../utils/invariant";

export type ImageSphereMove = "left" | "right" | "up" | "down";

export interface ImageSphereOptions {
  /** Holds the canvas and the list. A drag that starts in it turns the sphere. */
  readonly stage: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  /** One child per image. The first `img` of each is drawn. */
  readonly list: HTMLElement;
  /** An image was clicked, or a drag ended on it. */
  readonly onPick: (index: number) => void;
  /** The sphere cannot be drawn, so the list has to be shown. */
  readonly onFail: VoidFunction;
}

export interface ImageSphereHandle {
  /** Reads the images of the list again, and brings one to the front. The first call starts there. */
  update(index: number): void;
  /** The image next to the one that faces, or `undefined` at the edge. */
  neighbour(move: ImageSphereMove): number | undefined;
  destroy(): void;
}

interface Place {
  readonly ring: number;
  readonly lat: number;
  readonly lon: number;
}

interface Layout {
  readonly places: readonly Place[];
  /** The angle of the square an image fits in. */
  readonly step: number;
  readonly maxLat: number;
}

type Vector = readonly [number, number, number];

interface Tile {
  readonly index: number;
  readonly image: HTMLImageElement;
  /** On a sphere of radius 1: the middle, then the way to the right side and to the top side. */
  readonly middle: Vector;
  readonly right: Vector;
  readonly top: Vector;
}

const EYE = 3.2;
const FOCAL = Math.sqrt(EYE ** 2 - 1);
const FLICK_MS = 150;
const TURN = 2 * Math.PI;
const CELLS = 12;

const VERTEX = `#version 300 es
uniform mat3 tile;
uniform vec2 focal;
out vec2 at;
out float side;
void main() {
  int cell = gl_VertexID / 6;
  int corner = gl_VertexID % 6;
  ivec2 step = ivec2(corner == 1 || corner == 2 || corner == 4, corner == 2 || corner > 3);
  at = vec2(ivec2(cell % ${CELLS}, cell / ${CELLS}) + step) / ${CELLS}.0;
  vec3 place = normalize(tile * vec3(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 1.0));
  side = place.z * ${EYE} - 1.0;
  gl_Position = vec4(place.xy * focal, 0.0, ${EYE} - place.z);
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D image;
uniform float back;
in vec2 at;
in float side;
out vec4 color;
void main() {
  color = texture(image, at) * (side > 0.0 ? 1.0 : back);
}`;

const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const around = (angle: number): number => angle - TURN * Math.round(angle / TURN);

function layoutOf(count: number): Layout {
  for (let rows = 1; ; rows += 1) {
    const step = Math.min(Math.PI / 3, Math.PI / (rows + 1));
    const rings = Array.from({ length: rows }, (_, ring) => {
      const lat = ((rows - 1) / 2 - ring) * step;
      return { ring, lat, room: Math.floor((TURN * Math.cos(lat)) / step + 1e-6) };
    });
    const room = rings.reduce((sum, ring) => sum + ring.room, 0);
    if (room < count) continue;
    // The first images stand on the rings nearest to the equator.
    rings.sort((a, b) => Math.abs(a.lat) - Math.abs(b.lat) || b.lat - a.lat);
    const places: Place[] = [];
    let left = room;
    for (const { ring, lat, room: own } of rings) {
      const size = Math.round(((count - places.length) * own) / left);
      left -= own;
      for (let at = 0; at < size; at += 1) {
        places.push({ ring, lat, lon: (TURN * at) / size });
      }
    }
    return { places, step, maxLat: Math.abs((rings.at(-1) as { lat: number }).lat) };
  }
}

export function createImageSphere(options: ImageSphereOptions): ImageSphereHandle | undefined {
  const { stage, canvas, list, onPick, onFail } = options;
  const view = canvas.ownerDocument.defaultView;
  const gl = canvas.getContext("webgl2", { depth: false });
  if (!view || !gl) return undefined;
  const style = view.getComputedStyle(canvas);
  const read = (name: string): number => Number.parseFloat(style.getPropertyValue(name)) || 0;
  const textures = new Map<HTMLImageElement, WebGLTexture>();
  const dragged = new Set<"yaw" | "pitch">();
  const looks = { yaw: 0, pitch: 0 };
  const flick = { yaw: 0, pitch: 0 };
  let images: (HTMLImageElement | null)[] = [];
  let layout = layoutOf(0);
  let tiles: Tile[] = [];
  let current = -1;
  let turn: { yaw: number; pitch: number; start: number } | undefined;
  let uniform: Record<"tile" | "focal" | "back", WebGLUniformLocation | null>;
  let direction = 1;
  let detail = 0;
  let width = 0;
  let height = 0;
  let visible = false;
  let frame = 0;

  const setup = (): void => {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type) as WebGLShader;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    uniform = {
      tile: gl.getUniformLocation(program, "tile"),
      focal: gl.getUniformLocation(program, "focal"),
      back: gl.getUniformLocation(program, "back"),
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  };

  const forget = (): void => {
    for (const texture of textures.values()) gl.deleteTexture(texture);
    textures.clear();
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

  // In CSS pixels: how far a point at the front moves when the sphere turns by one radian.
  const reach = (): number => (FOCAL / (EYE - 1)) * (Math.min(width, height) / 2) || 1;
  const lonOf = (place: Place): number => place.lon * direction;

  const tileOf = (place: Place, index: number, half: number): Tile[] => {
    const image = images[index];
    if (!image?.complete || image.naturalWidth === 0) return [];
    const longest = Math.max(image.naturalWidth, image.naturalHeight);
    const across = (half * image.naturalWidth) / longest;
    const up = (half * image.naturalHeight) / longest;
    const lon = lonOf(place) - looks.yaw;
    const [sinLon, cosLon] = [Math.sin(lon), Math.cos(lon)];
    const [sinLat, cosLat] = [Math.sin(place.lat), Math.cos(place.lat)];
    const [sinPitch, cosPitch] = [Math.sin(looks.pitch), Math.cos(looks.pitch)];
    const seen = (x: number, y: number, z: number, size: number): Vector => [
      x * size,
      (y * cosPitch - z * sinPitch) * size,
      (y * sinPitch + z * cosPitch) * size,
    ];
    return [
      {
        index,
        image,
        middle: seen(sinLon * cosLat, sinLat, cosLon * cosLat, 1),
        right: seen(cosLon, 0, -sinLon, across),
        top: seen(-sinLon * sinLat, cosLat, -cosLon * sinLat, up),
      },
    ];
  };

  const draw = (): void => {
    if (width === 0 || height === 0 || gl.isContextLost()) return;
    const ratio = view.devicePixelRatio;
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    const gap = Math.min(read("--sui-image-sphere-gap") / reach(), layout.step / 2);
    const angle = (layout.step - gap) / 2;
    const short = Math.min(width, height);
    const side = (short * FOCAL * Math.sin(angle)) / (EYE - Math.cos(angle));
    stage.style.setProperty("--sui-image-sphere-side", `${side.toFixed(1)}px`);
    stage.style.setProperty("--sui-image-sphere-middle", `${(height / 2).toFixed(1)}px`);
    if (side * ratio > detail) {
      detail = 2 ** Math.ceil(Math.log2(side * ratio));
      forget();
    }
    tiles = layout.places
      .flatMap((place, index) => tileOf(place, index, Math.tan(angle)))
      .sort((a, b) => a.middle[2] - b.middle[2]);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uniform.focal, (FOCAL * short) / width, (FOCAL * short) / height);
    gl.uniform1f(uniform.back, read("--sui-image-sphere-back"));
    for (const { image, right, top, middle } of tiles) {
      try {
        gl.bindTexture(gl.TEXTURE_2D, textureOf(image));
      } catch {
        warn(
          true,
          `the image sphere cannot read ${image.currentSrc}: an image of another origin needs crossorigin="anonymous" and a server that allows it`,
        );
        onFail();
        return;
      }
      gl.uniformMatrix3fv(uniform.tile, false, [...right, ...top, ...middle]);
      gl.drawArrays(gl.TRIANGLES, 0, 6 * CELLS ** 2);
    }
  };

  const tick = (now: number): void => {
    frame = 0;
    if (turn) {
      turn.start ||= now;
      const duration = read("--sui-image-sphere-duration") * 1000;
      const left = duration > 0 ? Math.max(1 - (now - turn.start) / duration, 0) : 0;
      const place = layout.places[current] as Place;
      looks.yaw = lonOf(place) - turn.yaw * left ** 3;
      looks.pitch = place.lat - turn.pitch * left ** 3;
      if (left === 0) turn = undefined;
    }
    if (turn) paint();
    draw();
  };
  const paint = (): void => {
    if (frame === 0 && visible) frame = view.requestAnimationFrame(tick);
  };

  const turnTo = (index: number): void => {
    const place = layout.places[index];
    const first = current === -1;
    current = place ? index : -1;
    direction = read("--sui-direction") || 1;
    turn = undefined;
    if (place && first) Object.assign(looks, { yaw: lonOf(place), pitch: place.lat });
    if (place && dragged.size === 0) {
      const yaw = around(lonOf(place) - looks.yaw);
      const pitch = place.lat - looks.pitch;
      if (Math.abs(yaw) + Math.abs(pitch) > 1e-6) turn = { yaw, pitch, start: 0 };
    }
    paint();
  };

  const nearest = (yaw: number, pitch: number): number => {
    let best = current;
    let most = -1;
    for (const [index, place] of layout.places.entries()) {
      const closeness =
        Math.sin(place.lat) * Math.sin(pitch) +
        Math.cos(place.lat) * Math.cos(pitch) * Math.cos(lonOf(place) - yaw);
      if (closeness > most) [best, most] = [index, closeness];
    }
    return best;
  };

  const clampPitch = (pitch: number): number =>
    Math.min(Math.max(pitch, -layout.maxLat), layout.maxLat);

  const drag = (angle: "yaw" | "pitch"): VoidFunction => {
    const sign = angle === "yaw" ? -1 : 1;
    let from = 0;
    const follow = ({ position }: DragAxisEvent): void => {
      const next = from + (sign * position) / reach();
      looks[angle] = angle === "pitch" ? clampPitch(next) : next;
      paint();
    };
    const settle = (): void => {
      dragged.delete(angle);
      if (dragged.size > 0) return;
      const wanted = nearest(looks.yaw + flick.yaw, clampPitch(looks.pitch + flick.pitch));
      turnTo(current);
      if (wanted !== current) onPick(wanted);
    };
    return trackDragAxis(stage, {
      axis: angle === "yaw" ? "inline" : "block",
      dir: "ltr",
      threshold: controlThreshold(stage),
      // A finger that goes up or down scrolls the page.
      canStart: (event) => angle === "yaw" || event.pointerType !== "touch",
      isDisabled: () => read("--sui-motion") === 0,
      onDragStart: (event) => {
        if (dragged.size === 0) Object.assign(flick, { yaw: 0, pitch: 0 });
        dragged.add(angle);
        turn = undefined;
        from = looks[angle];
        follow(event);
      },
      onDrag: follow,
      onDragEnd: ({ velocity }) => {
        flick[angle] = (sign * velocity * FLICK_MS) / reach();
        settle();
      },
      onDragCancel: settle,
    });
  };

  const pick = (event: MouseEvent): void => {
    const box = canvas.getBoundingClientRect();
    const short = Math.min(box.width, box.height) / 2;
    const x = (event.clientX - box.left - box.width / 2) / short / FOCAL;
    const y = (box.top + box.height / 2 - event.clientY) / short / FOCAL;
    // Where the line from the eye, (0, 0, EYE) + t (x, y, -1), goes through the sphere.
    const slope = 1 + x ** 2 + y ** 2;
    const inside = EYE ** 2 - slope * (EYE ** 2 - 1);
    if (inside < 0) return;
    for (const t of [(EYE - Math.sqrt(inside)) / slope, (EYE + Math.sqrt(inside)) / slope]) {
      const point: Vector = [x * t, y * t, EYE - t];
      const found = tiles.find(({ middle, right, top }) => {
        const far = dot(point, middle);
        return (
          far > 0 &&
          Math.abs(dot(point, right)) <= far * dot(right, right) &&
          Math.abs(dot(point, top)) <= far * dot(top, top)
        );
      });
      if (!found) continue;
      if (found.index !== current) onPick(found.index);
      return;
    }
  };

  const update = (index: number): void => {
    images = Array.from(list.children, (item) => item.querySelector("img"));
    const moved = images.length !== layout.places.length;
    if (moved) layout = layoutOf(images.length);
    for (const [image, texture] of textures) {
      if (images.includes(image)) continue;
      gl.deleteTexture(texture);
      textures.delete(image);
    }
    if (moved || index !== current) turnTo(index);
    paint();
  };

  const resize = new view.ResizeObserver((entries) => {
    for (const entry of entries) ({ width, height } = entry.contentRect);
    // Setting the size of a canvas clears it: drawn in the same frame, it does not blink.
    draw();
  });
  const intersection = new view.IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? false;
    paint();
  });

  const lost = (event: Event): void => event.preventDefault();
  const restored = (): void => {
    textures.clear();
    setup();
    paint();
  };

  setup();
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  resize.observe(canvas);
  intersection.observe(canvas);
  const disposers = [
    drag("yaw"),
    drag("pitch"),
    addDomEvent(canvas, "click", pick),
    addDomEvent(canvas, "transitionend", () => turnTo(current)),
    addDomEvent(
      list,
      "load",
      ({ target }) => {
        const texture = textures.get(target as HTMLImageElement);
        if (texture) gl.deleteTexture(texture);
        textures.delete(target as HTMLImageElement);
        paint();
      },
      { capture: true },
    ),
  ];

  return {
    update,
    neighbour(move) {
      const from = layout.places[current];
      if (!from) return undefined;
      const ring = from.ring + (move === "up" ? -1 : move === "down" ? 1 : 0);
      const others = [...layout.places.entries()].filter(([, place]) => place.ring === ring);
      if (move === "up" || move === "down") {
        const away = ([, place]: [number, Place]): number => Math.abs(around(place.lon - from.lon));
        return others.sort((a, b) => away(a) - away(b))[0]?.[0];
      }
      if (others.length < 2) return undefined;
      const step = (move === "right" ? 1 : -1) * direction;
      const at = others.findIndex(([index]) => index === current);
      return others.at((at + step) % others.length)?.[0];
    },
    destroy() {
      view.cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      for (const dispose of disposers) dispose();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      forget();
      stage.style.removeProperty("--sui-image-sphere-side");
      stage.style.removeProperty("--sui-image-sphere-middle");
    },
  };
}
