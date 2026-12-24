import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import { createNumberFormat, finiteOrNull } from "../../utils/chart-scale";
import { clampLevel } from "../../utils/level";
import { parts } from "./steps.anatomy";
import type {
  StepState,
  StepsApi,
  StepsItemProps,
  StepsMachineProps,
  StepsStep,
} from "./steps.types";

export function connect<T extends PropTypes>(
  props: StepsMachineProps,
  normalize: NormalizeProps<T>,
): StepsApi<T> {
  const { locale = "en-US", steps = [] } = props;
  const total = steps.length;
  const done = steps.filter((step) => step.state === "done").length;
  const first = (state: StepState) => steps.find((step) => step.state === state);
  const active = first("current") ?? first("failed");
  const spoken = active ?? first("pending") ?? steps[total - 1];
  const position = spoken === undefined ? 0 : steps.indexOf(spoken) + 1;
  const find = (key: string) => steps.find((step) => step.key === key);

  const currentValue = (step: StepsStep | undefined): number | null => {
    if (step?.state !== "current") return null;
    const value = finiteOrNull(step.value);
    return value === null ? null : clampLevel(value, 0, 1);
  };
  const reached = steps.reduce((sum, step) => sum + (currentValue(step) ?? 0), done);
  const ratio = total === 0 ? 0 : clampLevel(reached / total, 0, 1);

  const state: StepState = first("failed")
    ? "failed"
    : total > 0 && done === total
      ? "done"
      : first("current")
        ? "current"
        : "pending";

  const itemAttrs = (key: string) => ({ "data-state": find(key)?.state });

  return {
    position,
    total,
    statusText:
      spoken === undefined
        ? ""
        : props.positionText({ label: spoken.label, state: spoken.state, position, total }),
    getLabel: (key: string): string => find(key)?.label ?? "",
    getValueText: (key: string): string => {
      const value = currentValue(find(key));
      if (value === null) return "";
      return createNumberFormat(locale, { style: "percent", maximumFractionDigits: 0 })(value);
    },
    getStateText: (key: string): string => {
      const step = find(key);
      return step === undefined ? "" : props.stateText(step.state);
    },

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        dir: props.dir,
        "data-position": position,
        "data-total": total,
        "data-state": state,
        style: { "--sui-steps-ratio": String(ratio) },
      }),

    getStatusProps: (): T["element"] =>
      normalize.element({ ...parts.status.attrs, role: "status" }),

    getListProps: (): T["element"] =>
      normalize.element({ ...parts.list.attrs, "aria-label": props.label }),

    getItemProps: ({ stepKey }: StepsItemProps): T["element"] => {
      const index = steps.findIndex((step) => step.key === stepKey);
      return normalize.element({
        ...parts.item.attrs,
        ...itemAttrs(stepKey),
        "data-index": index === -1 ? undefined : index,
        "aria-current": active !== undefined && active.key === stepKey ? "step" : undefined,
      });
    },

    getMarkerProps: ({ stepKey }: StepsItemProps): T["element"] =>
      normalize.element({ ...parts.marker.attrs, ...itemAttrs(stepKey), "aria-hidden": "true" }),

    getItemLabelProps: ({ stepKey }: StepsItemProps): T["element"] =>
      normalize.element({ ...parts.itemLabel.attrs, ...itemAttrs(stepKey) }),

    getItemValueProps: ({ stepKey }: StepsItemProps): T["element"] =>
      normalize.element({ ...parts.itemValue.attrs, ...itemAttrs(stepKey) }),

    getItemStateProps: ({ stepKey }: StepsItemProps): T["element"] =>
      normalize.element({ ...parts.itemState.attrs, ...itemAttrs(stepKey) }),
  };
}
