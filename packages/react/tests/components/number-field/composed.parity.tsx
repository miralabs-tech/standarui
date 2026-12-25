import { NumberField } from "../../../src/components/number-field/composed";
import {
  NumberFieldControl,
  NumberFieldDecrementTrigger,
  NumberFieldHiddenInput,
  NumberFieldIncrementTrigger,
  NumberFieldRoot,
} from "../../../src/components/number-field/number-field";
import type { ParityCase } from "../../composed.harness";

export const parity: readonly ParityCase[] = [
  {
    name: "number-field",
    composed: <NumberField id="quantity" aria-label="Quantity" defaultValue={2} min={0} />,
    parts: (
      <NumberFieldRoot id="quantity" defaultValue={2} min={0}>
        <NumberFieldControl aria-label="Quantity" />
        <NumberFieldIncrementTrigger />
        <NumberFieldDecrementTrigger />
      </NumberFieldRoot>
    ),
  },
  {
    name: "number-field",
    composed: (
      <NumberField
        id="price"
        name="price"
        locale="fr"
        formatOptions={{ style: "currency", currency: "EUR" }}
        defaultValue={1234.5}
        parts={{ control: { className: "x" }, incrementTrigger: { children: "+" } }}
      />
    ),
    parts: (
      <NumberFieldRoot
        id="price"
        name="price"
        locale="fr"
        formatOptions={{ style: "currency", currency: "EUR" }}
        defaultValue={1234.5}
      >
        <NumberFieldControl className="x" />
        <NumberFieldIncrementTrigger>+</NumberFieldIncrementTrigger>
        <NumberFieldDecrementTrigger />
        <NumberFieldHiddenInput />
      </NumberFieldRoot>
    ),
  },
];
