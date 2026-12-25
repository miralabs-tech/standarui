import { Sparkline } from "../../../src/components/sparkline/composed";
import {
  SparklineBar,
  SparklineDescription,
  SparklineLine,
  SparklineRoot,
} from "../../../src/components/sparkline/sparkline";
import type { ParityCase } from "../../composed.harness";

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
