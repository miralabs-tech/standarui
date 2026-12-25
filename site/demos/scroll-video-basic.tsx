import { scrollVideo } from "@standarui/core/site/scroll-video";
import { type ReactNode, useEffect, useState } from "react";
import clip from "./speaker.mp4";

export function ScrollVideoBasic(): ReactNode {
  const [src, setSrc] = useState<string>();
  useEffect(() => setSrc(new URL(clip, import.meta.url).href), []);

  return (
    <div data-demo="scroll-video">
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll box must be reachable by keyboard */}
      <section tabIndex={0} aria-label="A video that follows the scroll">
        <div ref={scrollVideo} data-scroll-video>
          <div>
            <video src={src} muted playsInline preload="none" />
            <p>Scroll to take it apart.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
