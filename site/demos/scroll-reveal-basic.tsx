import type { ReactNode } from "react";

const CARDS: readonly string[] = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];

export function ScrollRevealBasic(): ReactNode {
  return (
    <div data-demo="scroll-reveal">
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll box must be reachable by keyboard */}
      <section tabIndex={0} aria-label="Cards that appear on scroll">
        {CARDS.map((card) => (
          <div key={card} data-scroll-reveal="">
            {card}
          </div>
        ))}
      </section>
    </div>
  );
}
