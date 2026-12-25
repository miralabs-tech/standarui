import type { ReactNode } from "react";

const DRAWINGS: readonly { label: string; d: string }[] = [
  { label: "A rising line", d: "M5 70 L60 45 L110 58 L195 10" },
  { label: "A wave", d: "M5 40 C35 0 65 0 100 40 S165 80 195 40" },
  { label: "A check mark", d: "M60 40 L90 68 L145 14" },
  { label: "A loop", d: "M5 65 C150 65 150 5 100 5 S50 65 195 65" },
  { label: "A roof", d: "M20 70 L100 10 L180 70" },
];

export function PathDrawBasic(): ReactNode {
  return (
    <div data-demo="path-draw">
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll box must be reachable by keyboard */}
      <section tabIndex={0} aria-label="Drawings that draw on scroll">
        {DRAWINGS.map((drawing) => (
          <svg
            key={drawing.label}
            data-path-draw=""
            role="img"
            aria-label={drawing.label}
            viewBox="0 0 200 80"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path pathLength={1} d={drawing.d} />
          </svg>
        ))}
      </section>
    </div>
  );
}
