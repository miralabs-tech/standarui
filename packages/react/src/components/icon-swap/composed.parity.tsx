import { type ParityCase, SAVE, SHORTCUT } from "../../composed.harness";
import { IconSwap } from "./composed";
import { IconSwapFrom, IconSwapRoot, IconSwapTo } from "./icon-swap";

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
