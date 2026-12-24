import { TreeView, type TreeViewEntry } from "@standarui/react/tree-view";
import { type ReactNode, useState } from "react";

const DEPENDENCIES: readonly TreeViewEntry[] = [
  { value: "react", label: "react" },
  { value: "react-dom", label: "react-dom" },
];

export function TreeViewBasic(): ReactNode {
  const [dependencies, setDependencies] = useState<readonly TreeViewEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const load = (): void => {
    if (loading || dependencies.length > 0) return;
    setLoading(true);
    setTimeout(() => {
      setDependencies(DEPENDENCIES);
      setLoading(false);
    }, 800);
  };

  return (
    <div data-demo="tree-view">
      <TreeView
        label="Project"
        defaultExpanded={["src"]}
        onExpandedChange={({ expanded }) => {
          if (expanded.includes("node_modules")) load();
        }}
        items={[
          {
            value: "src",
            label: "src",
            children: [
              { value: "app", label: "app.tsx" },
              { value: "main", label: "main.tsx" },
            ],
          },
          {
            value: "node_modules",
            label: "node_modules",
            children: dependencies,
            busy: loading,
            note: "Loading…",
          },
          { value: "package", label: "package.json" },
        ]}
      />
    </div>
  );
}
