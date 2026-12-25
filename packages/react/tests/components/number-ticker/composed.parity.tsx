import { NumberTicker } from "../../../src/components/number-ticker/composed";
import {
  NumberTickerRoot,
  NumberTickerValue,
  NumberTickerVisual,
} from "../../../src/components/number-ticker/number-ticker";
import type { ParityCase } from "../../composed.harness";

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
