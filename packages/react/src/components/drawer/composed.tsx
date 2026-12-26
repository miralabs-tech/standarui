import type { ReactNode } from "react";
import { splitProps } from "../../split-props";
import { type DialogComposedProps, type DialogParts, dialogBody } from "../dialog/composed";
import {
  DialogBackdrop,
  DialogContent,
  DialogPortal,
  DialogPositioner,
  DialogRoot,
  DialogTrigger,
} from "../dialog/dialog";
import {
  DrawerBackdrop,
  DrawerContent,
  DrawerGrabber,
  type DrawerGrabberProps,
  DrawerPositioner,
  DrawerRoot,
  type DrawerRootProps,
} from "./drawer";

export interface DrawerParts extends DialogParts {
  readonly grabber?: DrawerGrabberProps | undefined;
}

export interface DrawerComposedProps
  extends Omit<DialogComposedProps, "role" | "disabled" | "presentation" | "parts">,
    Omit<DrawerRootProps, "children" | "disabled"> {
  /** Defaults to `"sheet"`. */
  readonly presentation?: DialogComposedProps["presentation"];
  /** Disables the trigger. To freeze the track, write the parts and use `DrawerRoot disabled`. */
  readonly disabled?: boolean | undefined;
  /** Names the grabber, and the part is placed only when it is given. */
  readonly grabberLabel?: string | undefined;
  readonly parts?: DrawerParts | undefined;
}

const DRAWER_PROPS = [
  "edge",
  "detents",
  "detent",
  "defaultDetent",
  "onDetentChange",
  "onDragEnd",
  "dismissible",
  "dismissThreshold",
  "draggable",
  "dragFrom",
  "stack",
  "stackElement",
] as const;

export function Drawer(props: DrawerComposedProps): ReactNode {
  const {
    trigger,
    title,
    description,
    children,
    actions,
    closeLabel,
    grabberLabel,
    container,
    parts,
    presentation = "sheet",
    ...rest
  } = props;
  const [drawer, dialog] = splitProps(rest, DRAWER_PROPS);
  const { id, ids, getRootNode, dir, intents } = dialog;

  return (
    <DialogRoot {...dialog} presentation={presentation}>
      {trigger === undefined ? null : <DialogTrigger render={trigger} {...parts?.trigger} />}
      <DrawerRoot
        {...drawer}
        id={id}
        ids={ids}
        getRootNode={getRootNode}
        dir={dir}
        intents={intents}
      >
        <DialogPortal container={container} {...parts?.portal}>
          <DialogBackdrop render={<DrawerBackdrop />} {...parts?.backdrop} />
          <DialogPositioner render={<DrawerPositioner />} {...parts?.positioner}>
            <DialogContent render={<DrawerContent />} {...parts?.content}>
              {dialogBody("Drawer", { title, description, children, actions, closeLabel, parts })}
              {grabberLabel ? (
                <DrawerGrabber aria-label={grabberLabel} {...parts?.grabber} />
              ) : null}
            </DialogContent>
          </DialogPositioner>
        </DialogPortal>
      </DrawerRoot>
    </DialogRoot>
  );
}
