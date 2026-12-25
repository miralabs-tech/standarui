import { type ReactNode, useRef } from "react";
import type { PartProps } from "../create-part";
import { useRender } from "../use-render";
import { useSafeLayoutEffect } from "../use-safe-layout-effect";

export interface SplitTextCssVars {
  // --- written ---
  /** On each piece: its rank, from 0. */
  "--sui-split-text-index": "<integer>";
  /** On the root: how many pieces there are. */
  "--sui-split-text-count": "<integer>";
}

export interface SplitTextProps extends Omit<PartProps<"span">, "children" | "asChild"> {
  /** The text. A short title reads best. */
  readonly children: string;
  /** What moves on its own, "word" by default. "character" separates the joined letters of scripts such as Arabic. */
  readonly by?: "word" | "character" | undefined;
}

const SEPARATORS = /([ \t\r\n]+)/;

function pieces(text: string, by: "word" | "character"): ReactNode[] {
  const segmenter =
    by === "character" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  return text.split(SEPARATORS).map((part, index) => {
    if (part === "") return null;
    if (index % 2 === 1) return part;
    const key = `${by}-${index}`;
    if (segmenter === null) {
      return (
        <span key={key} data-split-text-unit="">
          {part}
        </span>
      );
    }
    return (
      <span key={key} data-split-text-word="">
        {Array.from(segmenter.segment(part), ({ segment, index: at }) => (
          <span key={at} data-split-text-unit="">
            {segment}
          </span>
        ))}
      </span>
    );
  });
}

export function SplitText(props: SplitTextProps): ReactNode {
  const { children: text, by = "word", render, ...elementProps } = props;
  const node = useRef<HTMLSpanElement>(null);

  useSafeLayoutEffect(() => {
    const root = node.current;
    if (root === null) return;
    const units = root.querySelectorAll<HTMLElement>("[data-split-text-unit]");
    for (const [index, unit] of units.entries()) {
      unit.style.setProperty("--sui-split-text-index", String(index));
    }
    root.style.setProperty("--sui-split-text-count", String(units.length));
  }, [text, by]);

  return useRender({
    render,
    element: "span",
    props: { "data-split-text": "", ref: node },
    elementProps,
    children: (
      <>
        <span data-split-text-label="">{text}</span>
        <span aria-hidden="true">{pieces(text, by)}</span>
      </>
    ),
  });
}
