import { Button } from "@standarui/react/button";
import { CommandPalette } from "@standarui/react/command-palette";
import { type ReactNode, useState } from "react";

export function CommandPaletteBasic(): ReactNode {
  const [last, setLast] = useState("Nothing run yet");

  return (
    <div data-demo="command-palette">
      <CommandPalette
        trigger={<Button>Open the palette</Button>}
        label="Commands"
        placeholder="Search a command or a file"
        footer={
          <>
            <span>Enter to run</span>
            <span>Alt+Enter to show in folder</span>
          </>
        }
        onSelect={({ value }) => setLast(`Ran ${value}`)}
        onSecondarySelect={({ value }) => setLast(`Showed ${value} in its folder`)}
        options={[
          {
            id: "commands",
            label: "Commands",
            options: [
              { value: "New file", label: "New file" },
              { value: "Export report", label: "Export report" },
              { value: "Toggle theme", label: "Toggle theme" },
            ],
          },
          {
            id: "files",
            label: "Files",
            options: [
              { value: "report.pdf", label: "report.pdf", secondaryLabel: "Show in folder" },
              { value: "budget.xlsx", label: "budget.xlsx", secondaryLabel: "Show in folder" },
              { value: "notes.md", label: "notes.md", secondaryLabel: "Show in folder" },
            ],
          },
        ]}
      />
      <p>{last}</p>
    </div>
  );
}
