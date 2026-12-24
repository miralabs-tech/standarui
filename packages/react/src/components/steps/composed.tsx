import type { ReactNode } from "react";
import type { ComposedDecoration } from "../../composed";
import type { PartProps } from "../../create-part";
import {
  StepsItem,
  StepsItemLabel,
  StepsItemState,
  StepsItemValue,
  StepsList,
  StepsMarker,
  StepsRoot,
  StepsStatus,
  type UseStepsProps,
} from "./steps";

/** `icon` is drawn inside the marker. */
export type StepsEntry<Meta = never> = UseStepsProps["steps"][number] & ComposedDecoration<Meta>;

export interface StepsParts {
  readonly status?: PartProps<"div"> | undefined;
  readonly list?: PartProps<"ol"> | undefined;
  readonly item?: PartProps<"li"> | undefined;
  readonly marker?: PartProps<"span"> | undefined;
  readonly itemLabel?: PartProps<"span"> | undefined;
  readonly itemValue?: PartProps<"span"> | undefined;
  readonly itemState?: PartProps<"span"> | undefined;
}

export interface StepsComposedProps<Meta = never>
  extends Omit<UseStepsProps, "steps">,
    Omit<PartProps<"div", UseStepsProps>, "children"> {
  readonly steps: readonly StepsEntry<Meta>[];
  readonly renderStep?: ((step: StepsEntry<Meta>, defaults: ReactNode) => ReactNode) | undefined;
  readonly parts?: StepsParts | undefined;
}

export function Steps<Meta = never>(props: StepsComposedProps<Meta>): ReactNode {
  const { renderStep, parts, ...root } = props;

  return (
    <StepsRoot {...root}>
      <StepsStatus {...parts?.status} />
      <StepsList {...parts?.list}>
        {root.steps.map((step) => {
          const defaults = (
            <>
              <StepsMarker {...parts?.marker} stepKey={step.key}>
                {step.icon}
              </StepsMarker>
              <StepsItemLabel {...parts?.itemLabel} stepKey={step.key} />
              <StepsItemValue {...parts?.itemValue} stepKey={step.key} />
              <StepsItemState {...parts?.itemState} stepKey={step.key} />
            </>
          );
          return (
            <StepsItem {...parts?.item} key={step.key} stepKey={step.key}>
              {renderStep === undefined ? defaults : renderStep(step, defaults)}
            </StepsItem>
          );
        })}
      </StepsList>
    </StepsRoot>
  );
}
