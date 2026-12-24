export interface MeterArcOptions {
  /** Integer, at least 2. Default 40. */
  readonly segments?: number | undefined;
  /** Degrees covered, centred on the top, up to 360. Default 180. */
  readonly sweep?: number | undefined;
  /** Length of a segment as a fraction of the radius. Default 0.3. */
  readonly thickness?: number | undefined;
}

export interface MeterArcSegment {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface MeterArcGeometry {
  readonly viewBox: string;
  readonly segments: readonly MeterArcSegment[];
}

const RADIUS = 50;

// Room around the ends for round caps: half of the widest stroke that fits.
const PAD = 2;

// Rounded so that a server and a browser whose trigonometry differs in the last bit agree.
function round(value: number): number {
  return Math.round(value * 1000) / 1000 || 0;
}

export function getArcGeometry(options: MeterArcOptions = {}): MeterArcGeometry {
  const count = Math.max(2, Math.trunc(options.segments ?? 40));
  const sweep = Math.min(Math.max(options.sweep ?? 180, 1), 360);
  const inner = RADIUS * (1 - Math.min(Math.max(options.thickness ?? 0.3, 0), 1));
  // A full turn has no two ends: its last segment must not land on its first.
  const step = sweep / (sweep === 360 ? count : count - 1);

  const segments = Array.from({ length: count }, (_, index): MeterArcSegment => {
    const angle = ((index * step - sweep / 2) * Math.PI) / 180;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    return {
      x1: round(inner * sin),
      y1: round(-inner * cos),
      x2: round(RADIUS * sin),
      y2: round(-RADIUS * cos),
    };
  });

  const xs = segments.flatMap((segment) => [segment.x1, segment.x2]);
  const ys = segments.flatMap((segment) => [segment.y1, segment.y2]);
  const minX = Math.min(...xs) - PAD;
  const minY = Math.min(...ys) - PAD;
  const width = Math.max(...xs) + PAD - minX;
  const height = Math.max(...ys) + PAD - minY;

  return { viewBox: [minX, minY, width, height].map(round).join(" "), segments };
}
