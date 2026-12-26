import { getFirstTabbable, resolveEnvironment } from "@standarui/core";
import { createImageTunnel, type ImageTunnelHandle } from "@standarui/core/site/image-tunnel";
import {
  Children,
  type FocusEvent,
  isValidElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import type { PartProps } from "../create-part";
import { useIntentScopeHost } from "../nav";
import { useRender } from "../use-render";
import { useSafeLayoutEffect } from "../use-safe-layout-effect";

export interface ImageTunnelAttributes {
  /** On the root: "list" until the tunnel is drawn, and where it cannot be. */
  readonly "data-image-tunnel": "list" | "tunnel";
  /** An image: "current" is the one the scroll has reached, "other" is elsewhere. */
  readonly "data-image-tunnel-item": "current" | "other";
}

export interface ImageTunnelCssVars {
  // --- written ---
  /** On the root: how many images there are. */
  "--sui-image-tunnel-count": "<integer>";
  /** On an image in sight: where it is drawn, as a clip path over the stage. */
  "--sui-image-tunnel-shape": "<basic-shape>";
}

export interface ImageTunnelProps extends Omit<PartProps<"div">, "children" | "asChild"> {
  /** The images: one per child, which holds an `img`, and its title and link if it has any. */
  readonly children: ReactNode;
  /** Names the tunnel. */
  readonly label: string;
}

const STEPS: Readonly<Record<string, 1 | -1>> = {
  moveDown: 1,
  moveRight: 1,
  moveUp: -1,
  moveLeft: -1,
};

export function ImageTunnel(props: ImageTunnelProps): ReactNode {
  const { children, label, render, ...elementProps } = props;
  const images = Children.toArray(children);
  const count = images.length;
  const [drawn, setDrawn] = useState(false);
  const [current, setCurrent] = useState(0);
  const node = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const tunnel = useRef<ImageTunnelHandle>(undefined);
  const host = useIntentScopeHost();

  const move = (step: 1 | -1 | undefined): boolean => {
    const root = node.current;
    const target = current + (step ?? 0);
    if (!step || !root || !tunnel.current || target < 0 || target >= count) return false;
    if (resolveEnvironment(root).reducedMotion) return false;
    const link = getFirstTabbable(list.current?.children[target] as HTMLElement | undefined);
    (link ?? stage.current)?.focus({ preventScroll: true });
    tunnel.current.goTo(target);
    return true;
  };

  const latest = useRef(move);
  useSafeLayoutEffect(() => {
    latest.current = move;
  });

  useSafeLayoutEffect(() => {
    const fail = (): void => {
      tunnel.current?.destroy();
      tunnel.current = undefined;
      setDrawn(false);
    };
    tunnel.current = createImageTunnel({
      root: node.current as HTMLDivElement,
      stage: stage.current as HTMLDivElement,
      canvas: canvas.current as HTMLCanvasElement,
      list: list.current as HTMLUListElement,
      onReach: setCurrent,
      onFail: fail,
    });
    if (tunnel.current) setDrawn(true);
    return fail;
  }, []);

  useSafeLayoutEffect(() => {
    node.current?.style.setProperty("--sui-image-tunnel-count", String(count));
    tunnel.current?.update();
  });

  useEffect(
    () =>
      host?.pushScope((event) => latest.current(STEPS[event.intent]), {
        within: () => node.current,
      }),
    [host],
  );

  return useRender({
    render,
    element: "div",
    props: {
      ref: node,
      role: "group",
      "aria-label": label,
      "data-image-tunnel": drawn ? "tunnel" : "list",
      onFocus(event: FocusEvent<HTMLElement>) {
        const root = event.currentTarget;
        // A pressed link takes the focus too: scrolling then would move it from under the pointer.
        if (event.target.matches(":active")) return;
        const at = Array.from(list.current?.children ?? []).findIndex((item) =>
          item.contains(event.target),
        );
        if (at >= 0 && at !== current && !resolveEnvironment(root).reducedMotion) {
          tunnel.current?.goTo(at);
        }
      },
    },
    elementProps,
    children: (
      <div ref={stage} data-image-tunnel-stage="" tabIndex={-1}>
        {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas without tabindex takes no focus. */}
        <canvas ref={canvas} data-image-tunnel-canvas="" aria-hidden="true" />
        <ul ref={list} data-image-tunnel-list="">
          {images.map((image, at) => (
            <li
              key={isValidElement(image) ? image.key : at}
              data-image-tunnel-item={drawn ? (at === current ? "current" : "other") : ""}
              aria-current={drawn && at === current ? "true" : undefined}
            >
              {image}
            </li>
          ))}
        </ul>
      </div>
    ),
  });
}
