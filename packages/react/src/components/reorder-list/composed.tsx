import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import {
  ReorderListHandle,
  ReorderListItem,
  ReorderListMoveDown,
  ReorderListMoveUp,
  ReorderListRoot,
  type UseReorderListProps,
} from "./reorder-list";

export interface ReorderListParts {
  readonly item?: PartProps<"li"> | undefined;
  readonly handle?: PartProps<"span"> | undefined;
  readonly moveUp?: PartProps<"button"> | undefined;
  readonly moveDown?: PartProps<"button"> | undefined;
}

export interface ReorderListComposedProps<Item = unknown>
  extends Omit<UseReorderListProps, "items" | "onReorder">,
    Omit<PartProps<"ul", UseReorderListProps>, "children"> {
  /** In the order the app holds them. */
  readonly items: readonly Item[];
  readonly getKey: (item: Item) => string;
  readonly getLabel: (item: Item) => string;
  readonly onReorder?:
    | ((
        next: Item[],
        details: { readonly key: string; readonly from: number; readonly to: number },
      ) => void)
    | undefined;
  readonly children?: (item: Item) => ReactNode;
  readonly parts?: ReorderListParts | undefined;
}

export function ReorderList<Item>(props: ReorderListComposedProps<Item>): ReactNode {
  const { items, getKey, getLabel, onReorder, children, parts, ...root } = props;

  return (
    <ReorderListRoot
      {...root}
      items={items.map((item) => ({ key: getKey(item), label: getLabel(item) }))}
      onReorder={({ keys, key, from, to }) => {
        const byKey = new Map(items.map((item) => [getKey(item), item]));
        onReorder?.(
          keys.map((each) => byKey.get(each) as Item),
          { key, from, to },
        );
      }}
    >
      {items.map((item) => (
        <ReorderListItem {...parts?.item} key={getKey(item)} itemKey={getKey(item)}>
          <ReorderListHandle {...parts?.handle} />
          {children?.(item)}
          <ReorderListMoveUp {...parts?.moveUp} />
          <ReorderListMoveDown {...parts?.moveDown} />
        </ReorderListItem>
      ))}
    </ReorderListRoot>
  );
}
