import type { ParityCase } from "../../composed.harness";
import { Sparkline } from "./composed";
import { SparklineBar, SparklineDescription, SparklineLine, SparklineRoot } from "./sparkline";

export const parity: readonly ParityCase[] = [
  {
    name: "sparkline",
    composed: <Sparkline id="week" label="Week" values={[4, null, 5]} />,
    parts: (
      <SparklineRoot id="week" label="Week" values={[4, null, 5]}>
        <SparklineDescription />
        <SparklineBar index={0} />
        <SparklineBar index={1} />
        <SparklineBar index={2} />
      </SparklineRoot>
    ),
  },
  {
    name: "sparkline",
    composed: <Sparkline id="trend" label="Trend" variant="line" values={[1, 3, 2]} />,
    parts: (
      <SparklineRoot id="trend" label="Trend" variant="line" values={[1, 3, 2]}>
        <SparklineDescription />
        <SparklineLine />
      </SparklineRoot>
    ),
  },
];
