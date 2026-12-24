import { resolveEnvironment, trackEnvironment } from "@standarui/core";
import * as textShimmer from "@standarui/core/text-shimmer";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { PartProps } from "../../create-part";
import { normalizeProps } from "../../normalize-props";
import { useRender } from "../../use-render";
import { useSafeLayoutEffect } from "../../use-safe-layout-effect";

export interface TextShimmerProps
  extends textShimmer.TextShimmerMachineProps,
    PartProps<"span", textShimmer.TextShimmerMachineProps> {}

export function TextShimmer(props: TextShimmerProps): ReactNode {
  const {
    active,
    pauseAfter = textShimmer.DEFAULT_PAUSE_AFTER,
    render,
    asChild,
    children,
    ...elementProps
  } = props;
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const node = useRef<HTMLElement>(null);

  // After the first render, which has to match the server's.
  useSafeLayoutEffect(() => {
    if (!active) return;
    setReduced(resolveEnvironment(node.current).reducedMotion);
    return trackEnvironment(node.current, {
      onChange: (environment) => setReduced(environment.reducedMotion),
    });
  }, [active]);

  useEffect(() => {
    if (!active || pauseAfter === null) return;
    const timer = setTimeout(() => setPaused(true), pauseAfter);
    return () => {
      clearTimeout(timer);
      setPaused(false);
    };
  }, [active, pauseAfter]);

  const api = textShimmer.connect({ active }, normalizeProps, paused || reduced);

  return useRender({
    render,
    asChild,
    element: "span",
    props: { ...api.getRootProps(), ref: node },
    elementProps,
    children,
  });
}
