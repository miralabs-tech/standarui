import { describe, expect, it } from "vitest";
import { connect } from "../../../src/components/tree-view/tree-view.connect";
import { machine } from "../../../src/components/tree-view/tree-view.machine";
import type {
  TreeViewApi,
  TreeViewItemProps,
  TreeViewSchema,
} from "../../../src/components/tree-view/tree-view.types";
import { connectWithoutDom, type PlainPropTypes } from "../node-harness";

const ROWS: readonly TreeViewItemProps[] = [
  { value: "src", level: 1, position: 1, size: 2, expanded: true },
  { value: "main", level: 2, position: 1, size: 1 },
  { value: "readme", level: 1, position: 2, size: 2 },
];

function tabStops(props: { defaultValue?: readonly string[] }): string[] {
  const harness = connectWithoutDom<TreeViewSchema, TreeViewApi<PlainPropTypes>>({
    machine,
    connect,
    props,
  });
  return ROWS.filter((item) => harness.api().getItemProps(item).tabIndex === 0).map(
    (item) => item.value,
  );
}

describe("tree-view without a document", () => {
  it("holds one tab stop, on the first row, before the collection is read", () => {
    expect(tabStops({})).toEqual(["src"]);
    expect(tabStops({ defaultValue: ["main"] })).toEqual(["src"]);
  });
});
