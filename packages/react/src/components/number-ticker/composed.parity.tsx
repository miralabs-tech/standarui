import type { ParityCase } from "../../composed.harness";
import { NumberTicker } from "./composed";
import { NumberTickerRoot, NumberTickerValue, NumberTickerVisual } from "./number-ticker";

export const parity: readonly ParityCase[] = [
  {
    name: "number-ticker",
    composed: <NumberTicker id="total" value={1234.5} />,
    parts: (
      <NumberTickerRoot id="total" value={1234.5}>
        <NumberTickerVisual />
        <NumberTickerValue />
      </NumberTickerRoot>
    ),
  },
];
