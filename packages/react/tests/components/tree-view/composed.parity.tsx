import { TreeView } from "../../../src/components/tree-view/composed";
import {
  TreeViewContent,
  TreeViewItem,
  TreeViewItemIndicator,
  TreeViewItemText,
  TreeViewLabel,
  TreeViewNote,
  TreeViewRoot,
} from "../../../src/components/tree-view/tree-view";
import type { ParityCase } from "../../composed.harness";

export const parity: readonly ParityCase[] = [
  {
    name: "tree-view",
    composed: (
      <TreeView
        id="files"
        label="Files"
        defaultExpanded={["src"]}
        items={[
          { value: "src", label: "src", children: [], note: "Empty folder" },
          { value: "readme", label: "README.md" },
        ]}
      />
    ),
    parts: (
      <TreeViewRoot id="files" defaultExpanded={["src"]}>
        <TreeViewLabel>Files</TreeViewLabel>
        <TreeViewContent>
          <TreeViewItem value="src" label="src" level={1} position={1} size={2} expanded note>
            <TreeViewItemIndicator />
            <TreeViewItemText>src</TreeViewItemText>
          </TreeViewItem>
          <TreeViewNote value="src" level={2}>
            Empty folder
          </TreeViewNote>
          <TreeViewItem value="readme" label="README.md" level={1} position={2} size={2}>
            <TreeViewItemIndicator />
            <TreeViewItemText>README.md</TreeViewItemText>
          </TreeViewItem>
        </TreeViewContent>
      </TreeViewRoot>
    ),
  },
];
