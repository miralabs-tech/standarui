import { IconFill } from "../../../src/components/icon-fill/composed";
import {
  IconFillFill,
  IconFillOutline,
  IconFillRoot,
} from "../../../src/components/icon-fill/icon-fill";
import { glyph, type ParityCase } from "../../composed.harness";

const HEART = glyph("M8 14 2 8a3.5 3.5 0 0 1 6-4 3.5 3.5 0 0 1 6 4Z");

export const parity: readonly ParityCase[] = [
  {
    name: "icon-fill",
    composed: <IconFill value={0.6} label="Storage used" outline={HEART} fill={HEART} />,
    parts: (
      <IconFillRoot value={0.6} label="Storage used">
        <IconFillOutline>{HEART}</IconFillOutline>
        <IconFillFill>{HEART}</IconFillFill>
      </IconFillRoot>
    ),
  },
];
