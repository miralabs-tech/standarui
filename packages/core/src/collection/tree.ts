import type { Direction, NavigationIntent } from "../types";

export interface TreeRow<Node> {
  readonly node: Node;
  readonly value: string;
  readonly parent: string | null;
  /** 1-based. */
  readonly level: number;
  /** 1-based, among its siblings. */
  readonly position: number;
  readonly size: number;
  /** `undefined` on a leaf. */
  readonly expanded: boolean | undefined;
}

/** The visible rows of a tree, in order. `children: []` is a branch, no `children` a leaf. */
export function getTreeRows<
  Node extends { readonly value: string; readonly children?: readonly Node[] | undefined },
>(nodes: readonly Node[], expanded: readonly string[]): TreeRow<Node>[] {
  const open = new Set(expanded);
  const rows: TreeRow<Node>[] = [];

  const walk = (list: readonly Node[], parent: string | null, level: number): void => {
    list.forEach((node, index) => {
      const { value, children } = node;
      const isOpen = children === undefined ? undefined : open.has(value);
      rows.push({
        node,
        value,
        parent,
        level,
        position: index + 1,
        size: list.length,
        expanded: isOpen,
      });
      if (isOpen === true && children !== undefined) walk(children, value, level + 1);
    });
  };

  walk(nodes, null, 1);
  return rows;
}

export type TreeAction = "expand" | "collapse";

export function getTreeKeyAction(key: string, dir: Direction): TreeAction | null {
  if (key === "ArrowRight") return dir === "rtl" ? "collapse" : "expand";
  if (key === "ArrowLeft") return dir === "rtl" ? "expand" : "collapse";
  return null;
}

export function getTreeIntentAction(intent: NavigationIntent, dir: Direction): TreeAction | null {
  if (intent === "moveRight") return getTreeKeyAction("ArrowRight", dir);
  if (intent === "moveLeft") return getTreeKeyAction("ArrowLeft", dir);
  return null;
}
