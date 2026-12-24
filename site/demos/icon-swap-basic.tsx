import { Button } from "@standarui/react/button";
import { IconSwap } from "@standarui/react/icon-swap";
import { type ReactNode, useState } from "react";

export function IconSwapBasic(): ReactNode {
  const [playing, setPlaying] = useState(false);

  return (
    <Button
      aria-label={playing ? "Pause" : "Play"}
      onClick={() => setPlaying((value) => !value)}
      icon={
        <IconSwap
          swapped={playing}
          from={
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="1em"
              height="1em"
              fill="currentColor"
            >
              <path d="M7 5l12 7-12 7z" />
            </svg>
          }
          to={
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="1em"
              height="1em"
              fill="currentColor"
            >
              <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
            </svg>
          }
        />
      }
    />
  );
}
