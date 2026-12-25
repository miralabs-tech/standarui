import { SplitText } from "@standarui/react/site/split-text";
import type { ReactNode } from "react";

export function SplitTextBasic(): ReactNode {
  return (
    <div data-demo="split-text">
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll box must be reachable by keyboard */}
      <section tabIndex={0} aria-label="A title that appears on scroll">
        <p>Scroll down</p>
        {/* biome-ignore lint/a11y/useHeadingContent: the component gives the heading its content */}
        <SplitText render={<h2 />}>Every word rises into place</SplitText>
      </section>
    </div>
  );
}
