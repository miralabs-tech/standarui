import { IconSwap } from "../../../src/components/icon-swap/composed";
import {
  IconSwapFrom,
  IconSwapRoot,
  IconSwapTo,
} from "../../../src/components/icon-swap/icon-swap";
import { type ParityCase, SAVE, SHORTCUT } from "../../composed.harness";

export const parity: readonly ParityCase[] = [
  {
    name: "icon-swap",
    composed: <IconSwap from={SAVE} to={SHORTCUT} />,
    parts: (
      <IconSwapRoot>
        <IconSwapFrom>{SAVE}</IconSwapFrom>
        <IconSwapTo>{SHORTCUT}</IconSwapTo>
      </IconSwapRoot>
    ),
  },
  {
    name: "icon-swap",
    composed: <IconSwap swapped from={SAVE} to={SHORTCUT} />,
    parts: (
      <IconSwapRoot swapped>
        <IconSwapFrom>{SAVE}</IconSwapFrom>
        <IconSwapTo>{SHORTCUT}</IconSwapTo>
      </IconSwapRoot>
    ),
  },
];
