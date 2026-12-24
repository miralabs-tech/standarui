import type { ParityCase } from "../../composed.harness";
import { CheckMarkPath, CheckMarkRoot } from "./check-mark";
import { CheckMark } from "./composed";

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
