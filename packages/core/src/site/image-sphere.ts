import { addDomEvent } from "../dom/event";
import { createImageCanvas, type ImageFrame, shapeOf } from "../gl/image-canvas";
import { controlThreshold, type DragAxisEvent, trackDragAxis } from "../interaction/drag-axis";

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

type Place = {
  readonly ring: number;
  readonly lat: number;
  readonly lon: number;
};

type Layout = {
  readonly places: readonly Place[];
  /** The angle of the square an image fits in. */
  readonly step: number;
  readonly maxLat: number;
};

type Vector = readonly [number, number, number];

type Tile = {
  readonly index: number;
  readonly image: HTMLImageElement;
  /** On a sphere of radius 1: the middle, then the way to the right side and to the top side. */
  readonly middle: Vector;
  readonly right: Vector;
  readonly top: Vector;
};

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
  const drawing = createImageCanvas({
    canvas,
    list,
    vertex: VERTEX,
    fragment: FRAGMENT,
    draw: (frame) => draw(frame),
    onTune: () => turnTo(current),
    onFail,
  });
  if (!drawing) return undefined;
  const { read, paint } = drawing;
  const dragged = new Set<"yaw" | "pitch">();
  const looks = { yaw: 0, pitch: 0 };
  const flick = { yaw: 0, pitch: 0 };
  let layout = layoutOf(0);
  let tiles: Tile[] = [];
  let current = -1;
  let turn: { yaw: number; pitch: number; start: number } | undefined;
  let direction = 1;
  let short = 0;

  // In CSS pixels: how far a point at the front moves when the sphere turns by one radian.
  const reach = (): number => (FOCAL / (EYE - 1)) * (short / 2) || 1;
  const lonOf = (place: Place): number => place.lon * direction;

  const tileOf = (place: Place, index: number, half: number): Tile[] => {
    const image = drawing.images[index];
    const shape = shapeOf(image);
    if (!image || !shape) return [];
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
        right: seen(cosLon, 0, -sinLon, half * shape[0]),
        top: seen(-sinLon * sinLat, cosLat, -cosLon * sinLat, half * shape[1]),
      },
    ];
  };

  const settleOn = (now: number): void => {
    if (!turn) return;
    turn.start ||= now;
    const duration = read("--sui-image-sphere-duration") * 1000;
    const left = duration > 0 ? Math.min(Math.max(1 - (now - turn.start) / duration, 0), 1) : 0;
    const place = layout.places[current] as Place;
    looks.yaw = lonOf(place) - turn.yaw * left ** 3;
    looks.pitch = place.lat - turn.pitch * left ** 3;
    if (left === 0) turn = undefined;
  };

  const draw = ({ gl, now, width, height, uniform, use }: ImageFrame): boolean => {
    short = Math.min(width, height);
    settleOn(now);
    const gap = Math.min(read("--sui-image-sphere-gap") / reach(), layout.step / 2);
    const angle = (layout.step - gap) / 2;
    const side = (short * FOCAL * Math.sin(angle)) / (EYE - Math.cos(angle));
    stage.style.setProperty("--sui-image-sphere-side", `${side.toFixed(1)}px`);
    stage.style.setProperty("--sui-image-sphere-middle", `${(height / 2).toFixed(1)}px`);
    tiles = layout.places
      .flatMap((place, index) => tileOf(place, index, Math.tan(angle)))
      .sort((a, b) => a.middle[2] - b.middle[2]);
    gl.uniform2f(uniform("focal"), (FOCAL * short) / width, (FOCAL * short) / height);
    gl.uniform1f(uniform("back"), read("--sui-image-sphere-back"));
    for (const { image, right, top, middle } of tiles) {
      use(image, side);
      gl.uniformMatrix3fv(uniform("tile"), false, [...right, ...top, ...middle]);
      gl.drawArrays(gl.TRIANGLES, 0, 6 * CELLS ** 2);
    }
    return turn !== undefined;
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
    const scale = (FOCAL * Math.min(box.width, box.height)) / 2;
    const x = (event.clientX - box.left - box.width / 2) / scale;
    const y = (box.top + box.height / 2 - event.clientY) / scale;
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
    drawing.update();
    const { length } = drawing.images;
    const moved = length !== layout.places.length;
    if (moved) layout = layoutOf(length);
    if (moved || index !== current) turnTo(index);
  };

  const disposers = [drag("yaw"), drag("pitch"), addDomEvent(canvas, "click", pick)];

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
      for (const dispose of disposers) dispose();
      drawing.destroy();
      stage.style.removeProperty("--sui-image-sphere-side");
      stage.style.removeProperty("--sui-image-sphere-middle");
    },
  };
}
