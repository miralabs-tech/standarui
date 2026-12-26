import {
  AlertDialogAction,
  AlertDialogActions,
  AlertDialogCancel,
} from "../../../src/components/alert-dialog/alert-dialog";
import { ButtonRoot } from "../../../src/components/button/button";
import {
  DialogBackdrop,
  DialogCloseTrigger,
  DialogContent,
  DialogDescription,
  DialogPortal,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from "../../../src/components/dialog/dialog";
import { Drawer } from "../../../src/components/drawer/composed";
import {
  DrawerBackdrop,
  DrawerContent,
  DrawerGrabber,
  DrawerPositioner,
  DrawerRoot,
} from "../../../src/components/drawer/drawer";
import { NOOP, OFF, type ParityCase } from "../../composed.harness";

export const parity: readonly ParityCase[] = [
  {
    name: "drawer",
    composed: <Drawer id="filters" defaultOpen parts={OFF} title="Filters" />,
    parts: (
      <DialogRoot id="filters" defaultOpen presentation="sheet">
        <DrawerRoot id="filters">
          <DialogPortal disabled>
            <DialogBackdrop render={<DrawerBackdrop />} />
            <DialogPositioner render={<DrawerPositioner />}>
              <DialogContent render={<DrawerContent />}>
                <DialogTitle>Filters</DialogTitle>
              </DialogContent>
            </DialogPositioner>
          </DialogPortal>
        </DrawerRoot>
      </DialogRoot>
    ),
  },
  {
    name: "drawer",
    composed: (
      <Drawer
        id="filters"
        defaultOpen
        trigger={<ButtonRoot />}
        title="Filters"
        description="Narrow the list."
        closeLabel="Close"
        grabberLabel="Resize sheet"
        detents={[0.5, 1]}
        parts={OFF}
        actions={[
          { label: "Apply", onPress: NOOP },
          { label: "Cancel", cancel: true },
        ]}
      >
        <p>Every file in the list.</p>
      </Drawer>
    ),
    parts: (
      <DialogRoot id="filters" defaultOpen presentation="sheet">
        <DialogTrigger render={<ButtonRoot />} />
        <DrawerRoot id="filters" detents={[0.5, 1]}>
          <DialogPortal disabled>
            <DialogBackdrop render={<DrawerBackdrop />} />
            <DialogPositioner render={<DrawerPositioner />}>
              <DialogContent render={<DrawerContent />}>
                <DialogCloseTrigger aria-label="Close" />
                <DialogTitle>Filters</DialogTitle>
                <DialogDescription>Narrow the list.</DialogDescription>
                <p>Every file in the list.</p>
                <AlertDialogActions>
                  <AlertDialogAction index={0} onClick={NOOP}>
                    Apply
                  </AlertDialogAction>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                </AlertDialogActions>
                <DrawerGrabber aria-label="Resize sheet" />
              </DialogContent>
            </DialogPositioner>
          </DialogPortal>
        </DrawerRoot>
      </DialogRoot>
    ),
  },
  {
    name: "drawer",
    composed: (
      <Drawer
        id="filters"
        defaultOpen
        title="Filters"
        edge="start"
        dir="rtl"
        presentation="center"
        grabberLabel="Resize sheet"
        parts={{ ...OFF, grabber: { "aria-label": "Redimensionner" }, content: { className: "c" } }}
      />
    ),
    parts: (
      <DialogRoot id="filters" defaultOpen presentation="center" dir="rtl">
        <DrawerRoot id="filters" edge="start" dir="rtl">
          <DialogPortal disabled>
            <DialogBackdrop render={<DrawerBackdrop />} />
            <DialogPositioner render={<DrawerPositioner />}>
              <DialogContent render={<DrawerContent />} className="c">
                <DialogTitle>Filters</DialogTitle>
                <DrawerGrabber aria-label="Redimensionner" />
              </DialogContent>
            </DialogPositioner>
          </DialogPortal>
        </DrawerRoot>
      </DialogRoot>
    ),
  },
];
