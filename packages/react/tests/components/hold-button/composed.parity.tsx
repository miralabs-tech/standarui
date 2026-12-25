import { HoldButton } from "../../../src/components/hold-button/composed";
import {
  HoldButtonGauge,
  HoldButtonLabel,
  HoldButtonRoot,
} from "../../../src/components/hold-button/hold-button";
import type { ParityCase } from "../../composed.harness";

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
