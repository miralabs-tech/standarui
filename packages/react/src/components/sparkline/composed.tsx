import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import {
  SparklineBar,
  SparklineDescription,
  SparklineLine,
  SparklineRoot,
  type UseSparklineProps,
} from "./sparkline";

export interface SparklineParts {
  readonly bar?: PartProps<"rect"> | undefined;
  readonly line?: PartProps<"path"> | undefined;
}

export interface SparklineComposedProps
  extends UseSparklineProps,
    Omit<PartProps<"svg", UseSparklineProps>, "children"> {
  readonly parts?: SparklineParts | undefined;
}

export function Sparkline(props: SparklineComposedProps): ReactNode {
  const { parts, ...root } = props;

  return (
    <SparklineRoot {...root}>
      <SparklineDescription />
      {root.variant === "line" ? (
        <SparklineLine {...parts?.line} />
      ) : (
        root.values.map((_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a bar is its position in the series.
          <SparklineBar {...parts?.bar} key={index} index={index} />
        ))
      )}
    </SparklineRoot>
  );
}
