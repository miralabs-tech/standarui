import { Button } from "@standarui/react/button";
import {
  DialogBackdrop,
  DialogContent,
  DialogPortal,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from "@standarui/react/dialog";
import {
  DrawerBackdrop,
  DrawerContent,
  DrawerGrabber,
  DrawerPositioner,
  DrawerRoot,
} from "@standarui/react/drawer";
import type { ReactNode } from "react";

export function DrawerBasic(): ReactNode {
  return (
    <DialogRoot presentation="sheet">
      <DialogTrigger render={<Button />}>Open drawer</DialogTrigger>
      <DrawerRoot detents={[0.5, 1]}>
        <DialogPortal>
          <DialogBackdrop render={<DrawerBackdrop />} />
          <DialogPositioner render={<DrawerPositioner />}>
            <DialogContent render={<DrawerContent />}>
              <DrawerGrabber aria-label="Resize sheet" />
              <DialogTitle>Filters</DialogTitle>
              <p>Drag the sheet up or down. It resists past its highest height.</p>
            </DialogContent>
          </DialogPositioner>
        </DialogPortal>
      </DrawerRoot>
    </DialogRoot>
  );
}
