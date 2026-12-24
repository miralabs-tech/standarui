import { Sidebar, SidebarBlock, SidebarEntry } from "@standarui/react/sidebar";
import { type ReactNode, useState } from "react";

const PAGES = [
  { header: "Workspace", entries: ["Overview", "Activity", "Members"] },
  { header: "Settings", entries: ["General", "Billing"] },
];

export function SidebarBasic(): ReactNode {
  const [page, setPage] = useState("Overview");

  return (
    <Sidebar label="Project" presentation="inline">
      {PAGES.map((block) => (
        <SidebarBlock key={block.header} header={block.header} collapsible defaultOpen>
          {block.entries.map((entry) => (
            <SidebarEntry
              key={entry}
              label={entry}
              current={page === entry}
              link={<button type="button" onClick={() => setPage(entry)} />}
            />
          ))}
        </SidebarBlock>
      ))}
    </Sidebar>
  );
}
