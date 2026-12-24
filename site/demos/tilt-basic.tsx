import { trackDragAxis } from "@standarui/core";
import { tilt } from "@standarui/core/effects/tilt";
import { composeRefs } from "@standarui/react";
import type { ReactNode } from "react";

function draggable(node: HTMLElement | null): VoidFunction {
  const back = (): void => {
    node?.style.removeProperty("translate");
  };
  return trackDragAxis(node, {
    axis: "inline",
    onDrag: ({ position }) => {
      if (node) node.style.translate = `${position}px`;
    },
    onDragEnd: back,
    onDragCancel: back,
  });
}

const ref = composeRefs(draggable, tilt);

export function TiltBasic(): ReactNode {
  return (
    <div data-demo="tilt">
      <div ref={ref}>Drag me sideways</div>
    </div>
  );
}
