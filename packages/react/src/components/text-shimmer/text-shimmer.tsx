import * as textShimmer from "@standarui/core/text-shimmer";
import { type ReactNode, useEffect, useState } from "react";
import type { PartProps } from "../../create-part";
import { normalizeProps } from "../../normalize-props";
import { useRender } from "../../use-render";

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

  useEffect(() => {
    if (!active || pauseAfter === null) return;
    const timer = setTimeout(() => setPaused(true), pauseAfter);
    return () => {
      clearTimeout(timer);
      setPaused(false);
    };
  }, [active, pauseAfter]);

  const api = textShimmer.connect({ active }, normalizeProps, paused);

  return useRender({
    render,
    asChild,
    element: "span",
    props: api.getRootProps(),
    elementProps,
    children,
  });
}
