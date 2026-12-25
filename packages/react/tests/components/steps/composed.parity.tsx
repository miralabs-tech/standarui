import { Steps } from "../../../src/components/steps/composed";
import {
  StepsItem,
  StepsItemLabel,
  StepsItemState,
  StepsItemValue,
  StepsList,
  StepsMarker,
  StepsRoot,
  StepsStatus,
} from "../../../src/components/steps/steps";
import type { ParityCase } from "../../composed.harness";

const PROPS = {
  label: "Delivery",
  steps: [{ key: "dry", label: "Dry run", state: "current", value: 0.4 }],
  positionText: () => "Step 1 of 1: Dry run",
  stateText: (state: string) => state,
} as const;

export const parity: readonly ParityCase[] = [
  {
    name: "steps",
    composed: <Steps {...PROPS} />,
    parts: (
      <StepsRoot {...PROPS}>
        <StepsStatus />
        <StepsList>
          <StepsItem stepKey="dry">
            <StepsMarker stepKey="dry" />
            <StepsItemLabel stepKey="dry" />
            <StepsItemValue stepKey="dry" />
            <StepsItemState stepKey="dry" />
          </StepsItem>
        </StepsList>
      </StepsRoot>
    ),
  },
];
