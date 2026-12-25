import { describe, expect, it } from "vitest";
import { connect } from "../../../src/components/steps/steps.connect";
import type {
  StepState,
  StepsMachineProps,
  StepsStep,
} from "../../../src/components/steps/steps.types";
import { plainNormalizer } from "../node-harness";

const steps = (...states: StepState[]): StepsStep[] =>
  states.map((state, index) => ({ key: `k${index}`, label: `L${index}`, state }));

const api = (list: StepsStep[], extra: Partial<StepsMachineProps> = {}) =>
  connect(
    {
      label: "Delivery",
      steps: list,
      positionText: ({ position, total, label, state }) => `${position}/${total} ${label} ${state}`,
      stateText: (state) => `is ${state}`,
      ...extra,
    },
    plainNormalizer,
  );

const currentKeys = (list: StepsStep[]): string[] =>
  list
    .filter((step) => api(list).getItemProps({ stepKey: step.key })["aria-current"] === "step")
    .map((step) => step.key);

describe("steps", () => {
  it.each<[string, StepState[], string, string]>([
    ["all pending", ["pending", "pending"], "1/2 L0 pending", "pending"],
    ["one current", ["done", "current", "pending"], "2/3 L1 current", "current"],
    ["several current", ["done", "current", "current"], "2/3 L1 current", "current"],
    ["failed", ["done", "failed", "pending"], "2/3 L1 failed", "failed"],
    ["current before failed", ["failed", "current"], "2/2 L1 current", "failed"],
    ["failed before pending", ["pending", "failed"], "2/2 L1 failed", "failed"],
    ["a later step done first", ["current", "done", "pending"], "1/3 L0 current", "current"],
    ["all done", ["done", "done", "done"], "3/3 L2 done", "done"],
  ])("speaks of the right step: %s", (_, states, text, state) => {
    const result = api(steps(...states));

    expect(result.statusText).toBe(text);
    expect(result.getRootProps()).toMatchObject({ "data-state": state });
  });

  it("has nothing to say without a step", () => {
    const result = api([]);

    expect(result.position).toBe(0);
    expect(result.total).toBe(0);
    expect(result.statusText).toBe("");
    expect(result.getRootProps()).toMatchObject({
      "data-position": 0,
      "data-total": 0,
      "data-state": "pending",
      style: { "--sui-steps-ratio": "0" },
    });
  });

  it("marks one step at most as the current one", () => {
    expect(currentKeys(steps("done", "current", "current"))).toEqual(["k1"]);
    expect(currentKeys(steps("failed", "current"))).toEqual(["k1"]);
    expect(currentKeys(steps("done", "failed", "failed"))).toEqual(["k1"]);
    expect(currentKeys(steps("pending", "pending"))).toEqual([]);
    expect(currentKeys(steps("done"))).toEqual([]);
  });

  it("counts done steps and the value of the current ones", () => {
    const list: StepsStep[] = [
      { key: "a", label: "A", state: "done", value: 0.2 },
      { key: "b", label: "B", state: "current", value: 0.4 },
      { key: "c", label: "C", state: "current", value: 9 },
      { key: "d", label: "D", state: "pending", value: 0.5 },
    ];

    expect(api(list).getRootProps()).toMatchObject({ style: { "--sui-steps-ratio": "0.6" } });
  });

  it("clamps a value and ignores one that is not finite or not current", () => {
    const text = (state: StepState, value: number) =>
      api([{ key: "a", label: "A", state, value }]).getValueText("a");

    expect(text("current", 0.4)).toBe("40%");
    expect(text("current", 7)).toBe("100%");
    expect(text("current", -1)).toBe("0%");
    expect(text("current", Number.NaN)).toBe("");
    expect(text("current", Number.POSITIVE_INFINITY)).toBe("");
    expect(text("done", 0.4)).toBe("");
  });

  it("formats the percentage in its locale", () => {
    const list: StepsStep[] = [{ key: "a", label: "A", state: "current", value: 0.4 }];

    expect(api(list, { locale: "fr-FR" }).getValueText("a")).toMatch(/^40\s%$/);
  });
});
