import { type FocusEvent, type PointerEvent, type ReactNode, useState } from "react";
import { ToggleRoot, type ToggleRootProps } from "../components/toggle";
import type { PartProps } from "../create-part";
import { useRender } from "../use-render";

export interface MarqueePausedChangeDetails {
  readonly paused: boolean;
}

export interface MarqueeParts {
  readonly trigger?: ToggleRootProps | undefined;
}

export interface MarqueeAttributes {
  /** The window the content moves through; "swapped" when the original stands where its copy was, so a click reaches it. */
  readonly "data-marquee-viewport": "" | "swapped";
}

export interface MarqueeProps extends Omit<PartProps<"div">, "children" | "asChild"> {
  /** The items. They are rendered twice, the copy hidden from assistive technology: give them no id. */
  readonly children: ReactNode;
  /** Names the pause button, which stays pressed while the strip is paused. */
  readonly pauseLabel: string;
  /** Controlled: present means the app owns the value. */
  readonly paused?: boolean | undefined;
  readonly defaultPaused?: boolean | undefined;
  readonly onPausedChange?: ((details: MarqueePausedChangeDetails) => void) | undefined;
  /** Props of the pause button. Its children replace the label on screen, for an icon. */
  readonly parts?: MarqueeParts | undefined;
}

function isCopyUnder(event: PointerEvent<HTMLDivElement>): boolean {
  const [original, copy] = [...event.currentTarget.children].map((child) => {
    const { left, right } = child.getBoundingClientRect();
    return event.clientX >= left && event.clientX < right;
  });
  return original === false && copy === true;
}

function showFocused(viewport: HTMLElement, target: HTMLElement): void {
  const content = viewport.firstElementChild as HTMLElement;
  const run = content
    .getAnimations()
    .find((animation) => (animation as CSSAnimation).animationName === "sui-marquee");
  if (run === undefined) return;
  const strip = content.getBoundingClientRect();
  const box = target.getBoundingClientRect();
  const from =
    getComputedStyle(content).direction === "rtl" ? strip.right - box.right : box.left - strip.left;
  const share = Math.min(
    Math.max((from - (viewport.clientWidth - box.width) / 2) / strip.width, 0),
    1,
  );
  const duration = Number(run.effect?.getComputedTiming().duration);
  for (const copy of viewport.children) {
    for (const animation of copy.getAnimations()) {
      if ((animation as CSSAnimation).animationName === "sui-marquee") {
        animation.currentTime = share * duration;
      }
    }
  }
}

export function Marquee(props: MarqueeProps): ReactNode {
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
  const [swapped, setSwapped] = useState(false);
  const stopped = paused ?? own;
  const trigger = parts?.trigger;

  function bringOriginal(event: PointerEvent<HTMLDivElement>): void {
    if (isCopyUnder(event)) setSwapped(!swapped);
  }

  function followFocus(event: FocusEvent<HTMLDivElement>): void {
    const target: HTMLElement = event.target;
    if (!target.matches(":focus-visible")) return;
    setSwapped(false);
    showFocused(event.currentTarget, target);
  }

  return useRender({
    render,
    element: "div",
    props: { "data-marquee": stopped ? "paused" : "running" },
    elementProps,
    children: (
      <>
        <ToggleRoot
          {...trigger}
          aria-label={pauseLabel}
          data-marquee-trigger=""
          pressed={stopped}
          onPressedChange={(details) => {
            trigger?.onPressedChange?.(details);
            setOwn(details.pressed);
            onPausedChange?.({ paused: details.pressed });
          }}
        >
          {trigger?.children ?? pauseLabel}
        </ToggleRoot>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: it only follows the focus and the pointer over its content */}
        <div
          data-marquee-viewport={swapped ? "swapped" : ""}
          onFocus={followFocus}
          onPointerMove={bringOriginal}
          onPointerDown={bringOriginal}
        >
          <div data-marquee-content="">{children}</div>
          <div data-marquee-content="" aria-hidden="true" inert>
            {children}
          </div>
        </div>
      </>
    ),
  });
}
