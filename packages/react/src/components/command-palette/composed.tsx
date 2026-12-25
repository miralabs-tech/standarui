import type * as commandPalette from "@standarui/core/command-palette";
import type { ReactNode } from "react";
import type { ComposedDecoration, ComposedGroup, ComposedTrigger } from "../../composed";
import type { PartProps } from "../../create-part";
import type { PortalProps } from "../../portal";
import { splitProps } from "../../split-props";
import type { DialogParts } from "../dialog/composed";
import {
  DialogBackdrop,
  DialogCloseTrigger,
  DialogContent,
  DialogPortal,
  DialogPositioner,
  DialogRoot,
  DialogTrigger,
  type UseDialogProps,
} from "../dialog/dialog";
import {
  CommandPaletteContent,
  CommandPaletteControl,
  CommandPaletteEmpty,
  CommandPaletteFooter,
  CommandPaletteItem,
  CommandPaletteItemGroup,
  CommandPaletteItemGroupLabel,
  CommandPaletteItems,
  CommandPaletteItemText,
  CommandPaletteList,
  CommandPaletteRoot,
  type UseCommandPaletteProps,
} from "./command-palette";

export type CommandPaletteOption<Meta = never> = commandPalette.CommandPaletteOption &
  ComposedDecoration<Meta>;

export type CommandPaletteEntry<Meta = never> =
  | CommandPaletteOption<Meta>
  | ComposedGroup<CommandPaletteOption<Meta>>;

export interface CommandPaletteParts {
  readonly trigger?: DialogParts["trigger"];
  readonly portal?: DialogParts["portal"];
  readonly backdrop?: DialogParts["backdrop"];
  readonly positioner?: DialogParts["positioner"];
  readonly content?: DialogParts["content"];
  readonly closeTrigger?: DialogParts["closeTrigger"];
  readonly control?: PartProps<"input"> | undefined;
  readonly list?: PartProps<"div"> | undefined;
  readonly itemGroup?: Omit<PartProps<"div">, "id"> | undefined;
  readonly itemGroupLabel?: PartProps<"div"> | undefined;
  readonly item?:
    | Omit<
        PartProps<"div">,
        "id" | "ref" | "aria-labelledby" | "aria-describedby" | "aria-controls"
      >
    | undefined;
  readonly itemText?: PartProps<"span"> | undefined;
  readonly empty?: PartProps<"div"> | undefined;
  readonly footer?: PartProps<"div"> | undefined;
}

export interface CommandPaletteComposedProps<Meta = never>
  extends Omit<UseDialogProps, "label" | "role">,
    Omit<UseCommandPaletteProps, "options" | "filter" | "label"> {
  readonly trigger?: ComposedTrigger | undefined;
  /** Names the dialog, the field and the list. */
  readonly label: string;
  readonly options: readonly CommandPaletteEntry<Meta>[];
  readonly filter?:
    | ((option: CommandPaletteOption<Meta>, query: string) => boolean)
    | null
    | undefined;
  readonly emptyLabel?: ReactNode;
  readonly footer?: ReactNode;
  /** Names the close button, and the part is placed only when it is given. */
  readonly closeLabel?: string | undefined;
  readonly container?: PortalProps["container"] | undefined;
  readonly renderOption?:
    | ((option: CommandPaletteOption<Meta>, defaults: ReactNode) => ReactNode)
    | undefined;
  readonly parts?: CommandPaletteParts | undefined;
}

const PALETTE_PROPS = [
  "options",
  "filter",
  "defaultQuery",
  "onQueryChange",
  "busy",
  "onSelect",
  "onSecondarySelect",
  "loopFocus",
  "placeholder",
  "getResultsText",
] as const;

function renderItem<Meta>(
  option: CommandPaletteOption<Meta>,
  parts: CommandPaletteParts | undefined,
  render: ((option: CommandPaletteOption<Meta>, defaults: ReactNode) => ReactNode) | undefined,
): ReactNode {
  const defaults = (
    <>
      {option.icon}
      <CommandPaletteItemText {...parts?.itemText}>{option.label}</CommandPaletteItemText>
    </>
  );

  return (
    <CommandPaletteItem key={option.value} value={option.value} {...parts?.item}>
      {render === undefined ? defaults : render(option, defaults)}
    </CommandPaletteItem>
  );
}

export function CommandPalette<Meta = never>(props: CommandPaletteComposedProps<Meta>): ReactNode {
  const {
    trigger,
    label,
    emptyLabel = "No results",
    footer,
    closeLabel,
    container,
    renderOption,
    parts,
    ...rest
  } = props;
  const [palette, dialog] = splitProps(rest, PALETTE_PROPS);
  const { id, ids, getRootNode, intents } = dialog;

  return (
    <DialogRoot {...dialog} label={label}>
      {trigger === undefined ? null : <DialogTrigger render={trigger} {...parts?.trigger} />}
      <DialogPortal container={container} {...parts?.portal}>
        <DialogBackdrop {...parts?.backdrop} />
        <CommandPaletteRoot
          {...palette}
          id={id}
          ids={ids}
          getRootNode={getRootNode}
          intents={intents}
          label={label}
          filter={palette.filter as UseCommandPaletteProps["filter"]}
        >
          <DialogPositioner {...parts?.positioner}>
            <DialogContent render={<CommandPaletteContent />} {...parts?.content}>
              <CommandPaletteControl {...parts?.control} />
              {closeLabel ? (
                <DialogCloseTrigger aria-label={closeLabel} {...parts?.closeTrigger} />
              ) : null}
              <CommandPaletteList {...parts?.list}>
                <CommandPaletteItems>
                  {(entry) => {
                    const own = entry as CommandPaletteEntry<Meta>;
                    if (!("options" in own)) return renderItem(own, parts, renderOption);
                    return (
                      <CommandPaletteItemGroup id={own.id} {...parts?.itemGroup}>
                        <CommandPaletteItemGroupLabel {...parts?.itemGroupLabel}>
                          {own.label}
                        </CommandPaletteItemGroupLabel>
                        {own.options.map((option) => renderItem(option, parts, renderOption))}
                      </CommandPaletteItemGroup>
                    );
                  }}
                </CommandPaletteItems>
              </CommandPaletteList>
              <CommandPaletteEmpty {...parts?.empty}>{emptyLabel}</CommandPaletteEmpty>
              {footer == null ? null : (
                <CommandPaletteFooter {...parts?.footer}>{footer}</CommandPaletteFooter>
              )}
            </DialogContent>
          </DialogPositioner>
        </CommandPaletteRoot>
      </DialogPortal>
    </DialogRoot>
  );
}
