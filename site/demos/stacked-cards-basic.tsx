import { stackedCards } from "@standarui/core/site/stacked-cards";
import type { ReactNode } from "react";

const CARDS = ["First card", "Second card", "Third card", "Fourth card"];

export function StackedCardsBasic(): ReactNode {
  return (
    <div data-demo="stacked-cards">
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll box must be reachable by keyboard */}
      <section tabIndex={0} aria-label="Cards that stack on scroll">
        <ol ref={stackedCards}>
          {CARDS.map((card) => (
            <li key={card}>{card}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}
