import { getFirstTabbable, resolveEnvironment } from "@standarui/core";
import {
  createImageSphere,
  type ImageSphereHandle,
  type ImageSphereMove,
} from "@standarui/core/site/image-sphere";
import {
  Children,
  type FocusEvent,
  isValidElement,
  type KeyboardEvent,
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

export interface ImageSphereIndexChangeDetails {
  readonly index: number;
}

export interface ImageSphereParts {
  readonly prev?: ButtonRootProps | undefined;
  readonly next?: ButtonRootProps | undefined;
}

export interface ImageSphereAttributes {
  /** On the root: "list" until the sphere is drawn, and where it cannot be. */
  readonly "data-image-sphere": "list" | "sphere";
  /** An image: "current" faces, "other" is elsewhere on the sphere. */
  readonly "data-image-sphere-item": "current" | "other";
}

export interface ImageSphereCssVars {
  // --- written ---
  /** On the stage: the side of the square the image that faces fits in. */
  "--sui-image-sphere-side": "<length>";
  /** On the stage: how far the middle of the sphere is from its top. */
  "--sui-image-sphere-middle": "<length>";
}

export interface ImageSphereProps extends Omit<PartProps<"div">, "children" | "asChild"> {
  /** The images: one per child, which holds an `img`, and its title and link if it has any. */
  readonly children: ReactNode;
  /** Names the sphere. */
  readonly label: string;
  /** Names the button that shows the previous image. */
  readonly prevLabel: string;
  /** Names the button that shows the next image. */
  readonly nextLabel: string;
  /** The image that faces, from 0. Controlled: present means the app owns the value. */
  readonly index?: number | undefined;
  readonly defaultIndex?: number | undefined;
  readonly onIndexChange?: ((details: ImageSphereIndexChangeDetails) => void) | undefined;
  /** Props of the two buttons. Their children replace the label on screen, for an icon. */
  readonly parts?: ImageSphereParts | undefined;
}

const KEYS: Readonly<Record<string, ImageSphereMove>> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

const INTENTS: Readonly<Record<string, ImageSphereMove>> = {
  moveLeft: "left",
  moveRight: "right",
  moveUp: "up",
  moveDown: "down",
};

export function ImageSphere(props: ImageSphereProps): ReactNode {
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
  const images = Children.toArray(children);
  const count = images.length;
  const [own, setOwn] = useState(defaultIndex ?? 0);
  const [drawn, setDrawn] = useState(false);
  const wrap = (value: number): number => (count === 0 ? 0 : ((value % count) + count) % count);
  const current = wrap(index ?? own);
  const node = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const sphere = useRef<ImageSphereHandle>(undefined);
  const host = useIntentScopeHost();

  const show = (next: number): void => {
    const target = wrap(next);
    if (target === current) return;
    if (index === undefined) setOwn(target);
    onIndexChange?.({ index: target });
  };

  const move = (direction: ImageSphereMove | undefined): boolean => {
    const root = node.current;
    if (!direction || !root || resolveEnvironment(root).reducedMotion) return false;
    const target = sphere.current?.neighbour(direction);
    if (target === undefined) return false;
    const inside = stage.current?.contains(root.ownerDocument.activeElement);
    const link = getFirstTabbable(list.current?.children[target] as HTMLElement | undefined);
    // The title that had the focus is about to hide. The focus of the next one shows it.
    if (inside && link) link.focus({ preventScroll: true });
    else {
      if (inside) stage.current?.focus({ preventScroll: true });
      show(target);
    }
    return true;
  };

  const latest = useRef({ show, move });
  useSafeLayoutEffect(() => {
    latest.current = { show, move };
  });

  useSafeLayoutEffect(() => {
    const fail = (): void => {
      sphere.current?.destroy();
      sphere.current = undefined;
      setDrawn(false);
    };
    sphere.current = createImageSphere({
      stage: stage.current as HTMLDivElement,
      canvas: canvas.current as HTMLCanvasElement,
      list: list.current as HTMLUListElement,
      onPick: (picked) => latest.current.show(picked),
      onFail: fail,
    });
    if (sphere.current) setDrawn(true);
    return fail;
  }, []);

  useSafeLayoutEffect(() => sphere.current?.update(current));

  useEffect(
    () =>
      host?.pushScope((event) => latest.current.move(INTENTS[event.intent]), {
        within: () => node.current,
      }),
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
      "data-image-sphere": drawn ? "sphere" : "list",
      onKeyDown(event: KeyboardEvent<HTMLElement>) {
        if (event.defaultPrevented) return;
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (isTextEntryTarget(event.target)) return;
        if (move(KEYS[event.key])) event.preventDefault();
      },
      onFocus(event: FocusEvent<HTMLElement>) {
        const at = Array.from(list.current?.children ?? []).findIndex((item) =>
          item.contains(event.target),
        );
        if (at >= 0) show(at);
      },
    },
    elementProps,
    children: (
      <>
        <ButtonRoot
          {...prev}
          aria-label={prevLabel}
          data-image-sphere-prev=""
          onPress={(details) => {
            prev?.onPress?.(details);
            show(current - 1);
          }}
        >
          {prev?.children ?? prevLabel}
        </ButtonRoot>
        <ButtonRoot
          {...next}
          aria-label={nextLabel}
          data-image-sphere-next=""
          onPress={(details) => {
            next?.onPress?.(details);
            show(current + 1);
          }}
        >
          {next?.children ?? nextLabel}
        </ButtonRoot>
        <div ref={stage} data-image-sphere-stage="" tabIndex={-1}>
          {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas without tabindex takes no focus. */}
          <canvas ref={canvas} data-image-sphere-canvas="" aria-hidden="true" />
          <ul ref={list} data-image-sphere-list="">
            {images.map((image, at) => (
              <li
                key={isValidElement(image) ? image.key : at}
                data-image-sphere-item={drawn ? (at === current ? "current" : "other") : ""}
                aria-current={drawn && at === current ? "true" : undefined}
              >
                {image}
              </li>
            ))}
          </ul>
        </div>
      </>
    ),
  });
}
