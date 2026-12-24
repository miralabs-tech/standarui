import type { OptionItem } from "@standarui/core";
import type { ReactNode } from "react";
import type { ComposedDecoration, ComposedGroup } from "../../composed";
import type { PartProps } from "../../create-part";
import type { PortalProps } from "../../portal";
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
  type ComboboxPortalProps,
  ComboboxPositioner,
  ComboboxRoot,
  ComboboxTrigger,
  type UseComboboxProps,
} from "./combobox";

export type ComboboxOption<Meta = never> = OptionItem & ComposedDecoration<Meta>;

export type ComboboxEntry<Meta = never> =
  | ComboboxOption<Meta>
  | ComposedGroup<ComboboxOption<Meta>>;

export interface ComboboxParts {
  readonly control?: PartProps<"input"> | undefined;
  readonly trigger?: PartProps<"button"> | undefined;
  readonly hiddenInput?: PartProps<"input"> | undefined;
  readonly portal?: ComboboxPortalProps | undefined;
  readonly positioner?: PartProps<"div"> | undefined;
  readonly content?: PartProps<"div"> | undefined;
  readonly list?: PartProps<"div"> | undefined;
  readonly itemGroup?: Omit<PartProps<"div">, "id"> | undefined;
  readonly itemGroupLabel?: PartProps<"div"> | undefined;
  readonly item?:
    | Omit<
        PartProps<"div">,
        "id" | "ref" | "aria-labelledby" | "aria-describedby" | "aria-controls"
      >
    | undefined;
  readonly itemIndicator?: PartProps<"span"> | undefined;
  readonly itemText?: PartProps<"span"> | undefined;
  readonly empty?: PartProps<"div"> | undefined;
}

export interface ComboboxComposedProps<Meta = never>
  extends Omit<UseComboboxProps, "options" | "filter">,
    Omit<PartProps<"div", UseComboboxProps>, "children"> {
  readonly options: readonly ComboboxEntry<Meta>[];
  readonly filter?: ((option: ComboboxOption<Meta>, query: string) => boolean) | null | undefined;
  readonly emptyLabel?: ReactNode;
  readonly container?: PortalProps["container"] | undefined;
  readonly renderOption?:
    | ((option: ComboboxOption<Meta>, defaults: ReactNode) => ReactNode)
    | undefined;
  readonly parts?: ComboboxParts | undefined;
}

function renderItem<Meta>(
  option: ComboboxOption<Meta>,
  parts: ComboboxParts | undefined,
  render: ((option: ComboboxOption<Meta>, defaults: ReactNode) => ReactNode) | undefined,
): ReactNode {
  const defaults = (
    <>
      <ComboboxItemIndicator {...parts?.itemIndicator} />
      {option.icon}
      <ComboboxItemText {...parts?.itemText}>{option.label}</ComboboxItemText>
    </>
  );

  return (
    <ComboboxItem key={option.value} value={option.value} {...parts?.item}>
      {render === undefined ? defaults : render(option, defaults)}
    </ComboboxItem>
  );
}

export function Combobox<Meta = never>(props: ComboboxComposedProps<Meta>): ReactNode {
  const {
    filter,
    emptyLabel = "No results",
    container,
    renderOption,
    parts,
    label,
    "aria-label": ariaLabel,
    ...root
  } = props;

  return (
    <ComboboxRoot
      {...root}
      label={label ?? ariaLabel}
      filter={filter as UseComboboxProps["filter"]}
    >
      <ComboboxControl {...parts?.control} />
      <ComboboxTrigger {...parts?.trigger} />
      {root.name === undefined ? null : <ComboboxHiddenInput {...parts?.hiddenInput} />}
      <ComboboxPortal container={container} {...parts?.portal}>
        <ComboboxPositioner {...parts?.positioner}>
          <ComboboxContent {...parts?.content}>
            <ComboboxList {...parts?.list}>
              <ComboboxItems>
                {(entry) => {
                  const own = entry as ComboboxEntry<Meta>;
                  if (!("options" in own)) return renderItem(own, parts, renderOption);
                  return (
                    <ComboboxItemGroup id={own.id} {...parts?.itemGroup}>
                      <ComboboxItemGroupLabel {...parts?.itemGroupLabel}>
                        {own.label}
                      </ComboboxItemGroupLabel>
                      {own.options.map((option) => renderItem(option, parts, renderOption))}
                    </ComboboxItemGroup>
                  );
                }}
              </ComboboxItems>
            </ComboboxList>
            <ComboboxEmpty {...parts?.empty}>{emptyLabel}</ComboboxEmpty>
          </ComboboxContent>
        </ComboboxPositioner>
      </ComboboxPortal>
    </ComboboxRoot>
  );
}
