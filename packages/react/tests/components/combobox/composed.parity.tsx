import {
  ComboboxContent,
  ComboboxControl,
  ComboboxEmpty,
  ComboboxHiddenInput,
  ComboboxItem,
  ComboboxItemGroup,
  ComboboxItemGroupLabel,
  ComboboxItemIndicator,
  ComboboxItems,
  ComboboxItemText,
  ComboboxList,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxRoot,
  ComboboxTrigger,
} from "../../../src/components/combobox/combobox";
import { Combobox, type ComboboxEntry } from "../../../src/components/combobox/composed";
import type { ParityCase } from "../../composed.harness";

const FRUITS: readonly ComboboxEntry[] = [{ value: "apple", label: "Apple" }];

const GROUPED: readonly ComboboxEntry[] = [
  { id: "citrus", label: "Citrus", options: [{ value: "lemon", label: "Lemon" }] },
];

export const parity: readonly ParityCase[] = [
  {
    name: "combobox",
    composed: <Combobox id="fruit" aria-label="Fruit" options={FRUITS} defaultValue="apple" />,
    parts: (
      <ComboboxRoot id="fruit" label="Fruit" options={FRUITS} defaultValue="apple">
        <ComboboxControl />
        <ComboboxTrigger />
      </ComboboxRoot>
    ),
  },
  {
    name: "combobox",
    composed: (
      <Combobox
        id="citrus"
        name="citrus"
        aria-label="Citrus"
        options={GROUPED}
        defaultOpen
        parts={{ portal: { disabled: true }, control: { className: "x" } }}
      />
    ),
    parts: (
      <ComboboxRoot id="citrus" name="citrus" label="Citrus" options={GROUPED} defaultOpen>
        <ComboboxControl className="x" />
        <ComboboxTrigger />
        <ComboboxHiddenInput />
        <ComboboxPortal disabled>
          <ComboboxPositioner>
            <ComboboxContent>
              <ComboboxList>
                <ComboboxItems>
                  {() => (
                    <ComboboxItemGroup id="citrus">
                      <ComboboxItemGroupLabel>Citrus</ComboboxItemGroupLabel>
                      <ComboboxItem value="lemon">
                        <ComboboxItemIndicator />
                        <ComboboxItemText>Lemon</ComboboxItemText>
                      </ComboboxItem>
                    </ComboboxItemGroup>
                  )}
                </ComboboxItems>
              </ComboboxList>
              <ComboboxEmpty>No results</ComboboxEmpty>
            </ComboboxContent>
          </ComboboxPositioner>
        </ComboboxPortal>
      </ComboboxRoot>
    ),
  },
];
