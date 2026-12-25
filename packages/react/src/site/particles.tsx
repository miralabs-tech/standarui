import { type ReactNode, useEffect, useRef, useState } from "react";
import { ToggleRoot, type ToggleRootProps } from "../components/toggle";
import type { PartProps } from "../create-part";
import { useRender } from "../use-render";

export interface ParticlesPausedChangeDetails {
  readonly paused: boolean;
}

export interface ParticlesParts {
  readonly trigger?: ToggleRootProps | undefined;
}

export interface ParticlesAttributes {
  /** On the root: the dots move, or wait. */
  readonly "data-particles": "running" | "paused";
}

export interface ParticlesProps extends Omit<PartProps<"div">, "children" | "asChild"> {
  /** The content, shown over the dots. */
  readonly children?: ReactNode;
  /** Names the pause button, which stays pressed while the dots are paused. */
  readonly pauseLabel: string;
  /** Controlled: present means the app owns the value. */
  readonly paused?: boolean | undefined;
  readonly defaultPaused?: boolean | undefined;
  readonly onPausedChange?: ((details: ParticlesPausedChangeDetails) => void) | undefined;
  /** Props of the pause button. Its children replace the label on screen, for an icon. */
  readonly parts?: ParticlesParts | undefined;
}

type Dot = {
  x: number;
  y: number;
  readonly dx: number;
  readonly dy: number;
  readonly scale: number;
};

function newDot(): Dot {
  const angle = Math.random() * 2 * Math.PI;
  const scale = 0.5 + Math.random() / 2;
  return {
    x: Math.random(),
    y: Math.random(),
    dx: Math.cos(angle) * scale,
    dy: Math.sin(angle) * scale,
    scale,
  };
}

const wrap = (value: number): number => value - Math.floor(value);

function animate(
  canvas: HTMLCanvasElement,
  dots: Dot[],
  paused: boolean,
): VoidFunction | undefined {
  const view = canvas.ownerDocument.defaultView;
  const context = canvas.getContext("2d");
  if (!view || !context) return undefined;
  const style = view.getComputedStyle(canvas);
  const read = (name: string): number => Number.parseFloat(style.getPropertyValue(name));
  let width = 0;
  let height = 0;
  let visible = false;
  let frame = 0;
  let last = 0;

  const draw = (seconds: number): void => {
    const ratio = view.devicePixelRatio;
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    const size = read("--sui-particles-size");
    const step = read("--sui-particles-speed") * seconds;
    // Without the sheet every length is NaN: no dot is drawn.
    const count = Math.round((width * height) / Math.max(read("--sui-particles-gap"), 8) ** 2) || 0;
    while (dots.length < count) dots.push(newDot());
    dots.length = count;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = style.color;
    for (const dot of dots) {
      dot.x = wrap(dot.x + (dot.dx * step) / (width + size));
      dot.y = wrap(dot.y + (dot.dy * step) / (height + size));
      context.globalAlpha = dot.scale;
      context.beginPath();
      context.arc(
        dot.x * (width + size) - size / 2,
        dot.y * (height + size) - size / 2,
        (size * dot.scale) / 2,
        0,
        2 * Math.PI,
      );
      context.fill();
    }
  };
  const moves = (): boolean => visible && !paused && read("--sui-motion") === 1;
  const tick = (now: number): void => {
    // A tab that comes back does not make the dots leap.
    draw(last === 0 ? 0 : Math.min(now - last, 100) / 1000);
    last = now;
    frame = moves() ? view.requestAnimationFrame(tick) : 0;
  };
  const update = (): void => {
    view.cancelAnimationFrame(frame);
    if (width === 0 || height === 0) return;
    draw(0);
    last = 0;
    if (moves()) frame = view.requestAnimationFrame(tick);
  };

  const resize = new view.ResizeObserver((entries) => {
    for (const entry of entries) ({ width, height } = entry.contentRect);
    update();
  });
  const intersection = new view.IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? false;
    update();
  });
  resize.observe(canvas);
  intersection.observe(canvas);
  canvas.addEventListener("transitionend", update);

  return () => {
    view.cancelAnimationFrame(frame);
    resize.disconnect();
    intersection.disconnect();
    canvas.removeEventListener("transitionend", update);
  };
}

export function Particles(props: ParticlesProps): ReactNode {
  const {
    children,
    pauseLabel,
    paused,
    defaultPaused,
    onPausedChange,
    parts,
    render,
    ...elementProps
  } = props;
  const [own, setOwn] = useState(defaultPaused ?? false);
  const stopped = paused ?? own;
  const trigger = parts?.trigger;
  const canvas = useRef<HTMLCanvasElement>(null);
  const dots = useRef<Dot[]>([]);

  useEffect(() => animate(canvas.current as HTMLCanvasElement, dots.current, stopped), [stopped]);

  return useRender({
    render,
    element: "div",
    props: { "data-particles": stopped ? "paused" : "running" },
    elementProps,
    children: (
      <>
        {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas without tabindex takes no focus. */}
        <canvas ref={canvas} data-particles-canvas="" aria-hidden="true" />
        <ToggleRoot
          {...trigger}
          aria-label={pauseLabel}
          data-particles-trigger=""
          pressed={stopped}
          onPressedChange={(details) => {
            trigger?.onPressedChange?.(details);
            setOwn(details.pressed);
            onPausedChange?.({ paused: details.pressed });
          }}
        >
          {trigger?.children ?? pauseLabel}
        </ToggleRoot>
        {children}
      </>
    ),
  });
}
