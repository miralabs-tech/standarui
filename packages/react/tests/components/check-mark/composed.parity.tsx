import { CheckMarkPath, CheckMarkRoot } from "../../../src/components/check-mark/check-mark";
import { CheckMark } from "../../../src/components/check-mark/composed";
import type { ParityCase } from "../../composed.harness";

export const parity: readonly ParityCase[] = [
  {
    name: "check-mark",
    composed: <CheckMark />,
    parts: (
      <CheckMarkRoot>
        <CheckMarkPath />
      </CheckMarkRoot>
    ),
  },
  {
    name: "check-mark",
    composed: <CheckMark drawn label="Saved" />,
    parts: (
      <CheckMarkRoot drawn label="Saved">
        <CheckMarkPath />
      </CheckMarkRoot>
    ),
  },
];
