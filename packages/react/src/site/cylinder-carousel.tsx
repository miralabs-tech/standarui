import { getComputedDir, resolveEnvironment } from "@standarui/core";
import {
  Children,
  type FocusEvent,
  isValidElement,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { ButtonRoot, type ButtonRootProps } from "../components/button";
import type { PartProps } from "../create-part";
import { isTextEntryTarget, useIntentScopeHost } from "../nav";
import { useRender } from "../use-render";
import { useSafeLayoutEffect } from "../use-safe-layout-effect";

export interface CylinderCarouselIndexChangeDetails {
  readonly index: number;
}

export interface CylinderCarouselParts {
  readonly prev?: ButtonRootProps | undefined;
  readonly next?: ButtonRootProps | undefined;
}

export interface CylinderCarouselAttributes {
  /** A slide's place: "current" faces, "side" is seen on a side, "behind" is out of sight. */
  readonly "data-cylinder-carousel-item": "current" | "side" | "behind";
}

export interface CylinderCarouselCssVars {
  // --- written ---
  /** On the ring: how far the cylinder has turned, in slides. */
  "--sui-cylinder-carousel-turn": "<number>";
  /** On the ring: how many slides there are. */
  "--sui-cylinder-carousel-count": "<integer>";
  /** On each slide: its rank, from 0. */
  "--sui-cylinder-carousel-index": "<integer>";
}

export interface CylinderCarouselProps extends Omit<PartProps<"div">, "children" | "asChild"> {
  /** The slides: one per child. */
  readonly children: ReactNode;
  /** Names the carousel. */
  readonly label: string;
  /** Names the button that shows the previous slide. */
  readonly prevLabel: string;
  /** Names the button that shows the next slide. */
  readonly nextLabel: string;
  /** The slide that faces, from 0. Controlled: present means the app owns the value. */
  readonly index?: number | undefined;
  readonly defaultIndex?: number | undefined;
  readonly onIndexChange?: ((details: CylinderCarouselIndexChangeDetails) => void) | undefined;
  /** Props of the two buttons. Their children replace the label on screen, for an icon. */
  readonly parts?: CylinderCarouselParts | undefined;
}

function mod(value: number, count: number): number {
  return count === 0 ? 0 : ((value % count) + count) % count;
}

function nearest(turn: number, index: number, count: number): number {
  if (count === 0) return turn;
  const ahead = mod(index - turn, count);
  return turn + (ahead > count / 2 ? ahead - count : ahead);
}

function placeOf(slide: number, turn: number, count: number): "current" | "side" | "behind" {
  const ahead = mod(slide - turn, count);
  const away = Math.min(ahead, count - ahead) / count;
  if (away === 0) return "current";
  return away < 0.25 ? "side" : "behind";
}

export function CylinderCarousel(props: CylinderCarouselProps): ReactNode {
  const {
    children,
    label,
    prevLabel,
    nextLabel,
    index,
    defaultIndex,
    onIndexChange,
    parts,
    render,
    ...elementProps
  } = props;
  const slides = Children.toArray(children);
  const count = slides.length;
  const [own, setOwn] = useState(defaultIndex ?? 0);
  const turn = index === undefined ? own : nearest(own, index, count);
  if (turn !== own) setOwn(turn);
  const current = mod(turn, count);
  const [standing, setStanding] = useState(false);
  const node = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLUListElement>(null);
  const host = useIntentScopeHost();

  const show = (next: number): void => {
    const target = mod(next, count);
    if (target === current) return;
    if (index === undefined) setOwn(next);
    onIndexChange?.({ index: target });
  };

  const move = (side: -1 | 1, root: HTMLElement): boolean => {
    if (count < 2 || resolveEnvironment(root).reducedMotion) return false;
    show(turn + (getComputedDir(root) === "rtl" ? -side : side));
    return true;
  };

  const slideOf = (target: EventTarget): number =>
    Array.from(ring.current?.children ?? []).findIndex((slide) => slide.contains(target as Node));

  useSafeLayoutEffect(() => {
    const list = ring.current;
    if (list === null) return;
    list.style.setProperty("--sui-cylinder-carousel-turn", String(turn));
    list.style.setProperty("--sui-cylinder-carousel-count", String(count));
    for (const [at, slide] of Array.from(list.children).entries()) {
      (slide as HTMLElement).style.setProperty("--sui-cylinder-carousel-index", String(at));
    }
    // Computed while still a list, so the cylinder rule's transition does not play from 0.
    if (!standing) getComputedStyle(list).getPropertyValue("--sui-cylinder-carousel-turn");
  });

  useSafeLayoutEffect(() => setStanding(true), []);

  const onIntent = useRef<(intent: string) => boolean>(() => false);
  useSafeLayoutEffect(() => {
    onIntent.current = (intent) => {
      const root = node.current;
      if (root === null) return false;
      if (intent === "moveLeft") return move(-1, root);
      return intent === "moveRight" && move(1, root);
    };
  });

  useEffect(
    () =>
      host?.pushScope((event) => onIntent.current(event.intent), { within: () => node.current }),
    [host],
  );

  const prev = parts?.prev;
  const next = parts?.next;

  return useRender({
    render,
    element: "div",
    props: {
      ref: node,
      role: "group",
      "aria-label": label,
      "data-cylinder-carousel": standing ? "cylinder" : "list",
      onKeyDown(event: KeyboardEvent<HTMLElement>) {
        if (event.defaultPrevented) return;
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        if (isTextEntryTarget(event.target)) return;
        if (move(event.key === "ArrowLeft" ? -1 : 1, event.currentTarget)) event.preventDefault();
      },
      onFocus(event: FocusEvent<HTMLElement>) {
        if (!event.target.matches(":focus-visible")) return;
        const at = slideOf(event.target);
        if (at >= 0) show(nearest(turn, at, count));
      },
    },
    elementProps,
    children: (
      <>
        <ButtonRoot
          {...prev}
          aria-label={prevLabel}
          data-cylinder-carousel-prev=""
          onPress={(details) => {
            prev?.onPress?.(details);
            show(turn - 1);
          }}
        >
          {prev?.children ?? prevLabel}
        </ButtonRoot>
        <ButtonRoot
          {...next}
          aria-label={nextLabel}
          data-cylinder-carousel-next=""
          onPress={(details) => {
            next?.onPress?.(details);
            show(turn + 1);
          }}
        >
          {next?.children ?? nextLabel}
        </ButtonRoot>
        <ul
          ref={ring}
          data-cylinder-carousel-ring=""
          onClickCapture={(event: MouseEvent<HTMLUListElement>) => {
            const at = slideOf(event.target);
            if (!standing || at < 0 || placeOf(at, turn, count) !== "side") return;
            if (resolveEnvironment(event.currentTarget).reducedMotion) return;
            event.preventDefault();
            event.stopPropagation();
            show(nearest(turn, at, count));
          }}
        >
          {slides.map((slide, at) => {
            const place = standing ? placeOf(at, turn, count) : "";
            return (
              <li
                key={isValidElement(slide) ? slide.key : at}
                data-cylinder-carousel-item={place}
                aria-current={place === "current" ? "true" : undefined}
              >
                {slide}
              </li>
            );
          })}
        </ul>
      </>
    ),
  });
}
