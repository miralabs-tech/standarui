import type { ReactNode } from "react";

const CARDS: readonly string[] = ["down", "up", "left", "right", "down", "up", "left", "right"];

export function WipeRevealBasic(): ReactNode {
  return (
    <div data-demo="wipe-reveal">
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll box must be reachable by keyboard */}
      <section tabIndex={0} aria-label="Cards uncovered on scroll">
        {CARDS.map((card, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list with repeated values
          <div key={index} data-wipe-reveal={card}>
            {card}
          </div>
        ))}
      </section>
    </div>
  );
}
