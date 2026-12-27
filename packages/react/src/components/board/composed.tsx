import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import {
  BoardCard,
  BoardColumn,
  BoardColumnTitle,
  BoardHandle,
  BoardList,
  BoardRoot,
  type UseBoardProps,
} from "./board";

export interface BoardParts {
  readonly column?: PartProps<"section"> | undefined;
  readonly columnTitle?: PartProps<"h3"> | undefined;
  readonly list?: PartProps<"ul"> | undefined;
  readonly card?: PartProps<"li"> | undefined;
  readonly handle?: PartProps<"button"> | undefined;
  readonly slot?: PartProps<"li"> | undefined;
}

export interface BoardComposedColumn<Item = unknown> {
  readonly key: string;
  readonly label: string;
  readonly items: readonly Item[];
}

export interface BoardComposedProps<Item = unknown>
  extends Omit<UseBoardProps, "columns">,
    Omit<PartProps<"div", UseBoardProps>, "children"> {
  /** Names the board. */
  readonly label: string;
  /** In the order the app holds them. */
  readonly columns: readonly BoardComposedColumn<Item>[];
  readonly getKey: (item: Item) => string;
  readonly getLabel: (item: Item) => string;
  readonly children?: (item: Item) => ReactNode;
  readonly parts?: BoardParts | undefined;
}

export function Board<Item>(props: BoardComposedProps<Item>): ReactNode {
  const { label, columns, getKey, getLabel, children, parts, ...root } = props;

  return (
    <BoardRoot
      {...root}
      aria-label={label}
      columns={columns.map((column) => ({
        key: column.key,
        label: column.label,
        items: column.items.map((item) => ({ key: getKey(item), label: getLabel(item) })),
      }))}
    >
      {columns.map((column) => (
        <BoardColumn {...parts?.column} key={column.key} columnKey={column.key}>
          <BoardColumnTitle {...parts?.columnTitle}>{column.label}</BoardColumnTitle>
          <BoardList {...parts?.list} slotProps={parts?.slot}>
            {column.items.map((item) => (
              <BoardCard {...parts?.card} key={getKey(item)} cardKey={getKey(item)}>
                <BoardHandle {...parts?.handle} />
                {children?.(item)}
              </BoardCard>
            ))}
          </BoardList>
        </BoardColumn>
      ))}
    </BoardRoot>
  );
}
