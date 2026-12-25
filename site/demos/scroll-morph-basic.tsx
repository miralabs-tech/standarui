import type { ReactNode } from "react";

const TILES: readonly string[] = ["One", "Two", "Three", "Four", "Five"];

export function ScrollMorphBasic(): ReactNode {
  return (
    <div data-demo="scroll-morph">
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll box must be reachable by keyboard */}
      <section tabIndex={0} aria-label="Tiles that grow on scroll">
        {TILES.map((tile) => (
          <div key={tile} data-scroll-morph="">
            {tile}
          </div>
        ))}
      </section>
    </div>
  );
}
