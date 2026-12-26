import { Button } from "@standarui/react/button";
import { Drawer } from "@standarui/react/drawer";
import type { ReactNode } from "react";

export function DrawerBasic(): ReactNode {
  return (
    <Drawer
      trigger={<Button>Open drawer</Button>}
      title="Filters"
      detents={[0.5, 1]}
      grabberLabel="Resize sheet"
    >
      <p>Drag the sheet up or down. It resists past its highest height.</p>
    </Drawer>
  );
}
