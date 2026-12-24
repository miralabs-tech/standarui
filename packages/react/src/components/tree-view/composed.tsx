import type { ReactNode } from "react";
import type { ComposedDecoration } from "../../composed";
import type { PartProps } from "../../create-part";
import {
  TreeViewContent,
  TreeViewItem,
  TreeViewItemIndicator,
  TreeViewItems,
  TreeViewItemText,
  TreeViewLabel,
  TreeViewNote,
  TreeViewRoot,
  type UseTreeViewProps,
} from "./tree-view";

export interface TreeViewEntry<Meta = never> extends ComposedDecoration<Meta> {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean | undefined;
  readonly children?: readonly TreeViewEntry<Meta>[] | undefined;
  readonly busy?: boolean | undefined;
  /** Shown in place of the children while the branch is expanded and has none. */
  readonly note?: string | undefined;
}

type Row<Element extends keyof React.JSX.IntrinsicElements> = Omit<
  PartProps<Element>,
  "id" | "ref" | "aria-labelledby" | "aria-describedby"
>;

export interface TreeViewParts {
  readonly label?: PartProps<"span"> | undefined;
  readonly content?: PartProps<"div"> | undefined;
  readonly item?: Row<"div"> | undefined;
  readonly itemIndicator?: Row<"span"> | undefined;
  readonly itemText?: Row<"span"> | undefined;
  readonly note?: Row<"div"> | undefined;
}

export interface TreeViewComposedProps<Meta = never>
  extends UseTreeViewProps,
    Omit<PartProps<"div", UseTreeViewProps>, "children"> {
  readonly items: readonly TreeViewEntry<Meta>[];
  readonly renderItem?: ((item: TreeViewEntry<Meta>, defaults: ReactNode) => ReactNode) | undefined;
  readonly parts?: TreeViewParts | undefined;
}

export function TreeView<Meta = never>(props: TreeViewComposedProps<Meta>): ReactNode {
  const { items, label, renderItem, parts, ...root } = props;

  return (
    <TreeViewRoot {...root}>
      {label == null ? null : <TreeViewLabel {...parts?.label}>{label}</TreeViewLabel>}
      <TreeViewContent {...parts?.content}>
        <TreeViewItems items={items}>
          {(row) => {
            const item = row.node;
            const note =
              row.expanded === true && item.children?.length === 0 ? item.note : undefined;
            const defaults = (
              <>
                <TreeViewItemIndicator {...parts?.itemIndicator} />
                {item.icon}
                <TreeViewItemText {...parts?.itemText}>{item.label}</TreeViewItemText>
              </>
            );

            return (
              <>
                <TreeViewItem
                  {...parts?.item}
                  value={row.value}
                  label={item.label}
                  disabled={item.disabled}
                  level={row.level}
                  position={row.position}
                  size={row.size}
                  expanded={row.expanded}
                  busy={item.busy}
                  note={note !== undefined}
                >
                  {renderItem === undefined ? defaults : renderItem(item, defaults)}
                </TreeViewItem>
                {note === undefined ? null : (
                  <TreeViewNote {...parts?.note} value={row.value} level={row.level + 1}>
                    {note}
                  </TreeViewNote>
                )}
              </>
            );
          }}
        </TreeViewItems>
      </TreeViewContent>
    </TreeViewRoot>
  );
}
