import { Marquee } from "@standarui/react/site/marquee";
import type { ReactNode } from "react";

const TOPICS = ["Design", "Accessibility", "Performance", "Releases", "Guides"];

export function MarqueeBasic(): ReactNode {
  return (
    <div data-demo="marquee">
      <Marquee pauseLabel="Pause">
        {TOPICS.map((topic) => (
          <a key={topic} href={`#${topic.toLowerCase()}`}>
            {topic}
          </a>
        ))}
      </Marquee>
    </div>
  );
}
