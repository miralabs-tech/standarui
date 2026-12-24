import type { ParityCase } from "../../composed.harness";
import { HoldButton } from "./composed";
import { HoldButtonGauge, HoldButtonLabel, HoldButtonRoot } from "./hold-button";

export const parity: readonly ParityCase[] = [
  {
    name: "hold-button",
    composed: <HoldButton id="remove">Delete</HoldButton>,
    parts: (
      <HoldButtonRoot id="remove">
        <HoldButtonGauge />
        <HoldButtonLabel>Delete</HoldButtonLabel>
      </HoldButtonRoot>
    ),
  },
  {
    name: "hold-button",
    composed: (
      <HoldButton id="remove" disabled render={<a href="/docs" />}>
        Delete
      </HoldButton>
    ),
    parts: (
      <HoldButtonRoot id="remove" disabled render={<a href="/docs" />}>
        <HoldButtonGauge />
        <HoldButtonLabel>Delete</HoldButtonLabel>
      </HoldButtonRoot>
    ),
  },
];
