import { ImageTunnel } from "@standarui/react/site/image-tunnel";
import type { ReactNode } from "react";

const PROJECTS = [
  "Harbour",
  "Orchard",
  "Lighthouse",
  "Quarry",
  "Meadow",
  "Viaduct",
  "Glacier",
  "Vineyard",
  "Dune",
  "Canal",
  "Forest",
  "Summit",
  "Lagoon",
  "Prairie",
  "Island",
  "Gorge",
  "Delta",
  "Plateau",
];

function picture(index: number): string {
  const hue = index * 40;
  const peak = 90 + ((index * 53) % 90);
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240">
      <rect width="320" height="240" fill="hsl(${hue} 70% 82%)"/>
      <circle cx="${60 + ((index * 71) % 200)}" cy="70" r="28" fill="hsl(${hue + 40} 90% 65%)"/>
      <path d="M0 240V${peak + 40}L90 ${peak}L180 ${peak + 60}L250 ${peak + 10}L320 ${peak + 50}V240Z" fill="hsl(${hue} 45% 45%)"/>
      <path d="M0 240V200L120 170L320 210V240Z" fill="hsl(${hue} 50% 28%)"/>
    </svg>`,
  )}`;
}

export function ImageTunnelBasic(): ReactNode {
  return (
    <div data-demo="image-tunnel">
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll box must be reachable by keyboard */}
      <section tabIndex={0} aria-label="A tunnel that follows the scroll">
        <ImageTunnel label="Projects">
          {PROJECTS.map((name, index) => (
            <a key={name} href={`#${name.toLowerCase()}`}>
              <img src={picture(index)} alt="" width={320} height={240} />
              {name}
            </a>
          ))}
        </ImageTunnel>
      </section>
    </div>
  );
}
