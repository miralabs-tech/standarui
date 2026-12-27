import { addDomEvent } from "../../dom/event";
import { contains, getEventTarget } from "../../dom/query";
import { trackDismissableLayer } from "../../interaction/dismissable";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { getGroupEl, getRootEl, getRootId, getTriggerEl } from "./swipe-actions.dom";
import { type SwipeController, trackSwipe } from "./swipe-actions.swipe";
import type { SwipeActionsSchema, SwipeActionsSide } from "./swipe-actions.types";

const OPENED = "sui-swipe-actions-open";

const controllers = new WeakMap<HTMLElement, SwipeController>();

function restOn(params: MachineParams<SwipeActionsSchema>, side: SwipeActionsSide | null): void {
  const root = getRootEl(params.scope);
  if (root !== null) controllers.get(root)?.rest(side);
}

export const machine: Machine<SwipeActionsSchema> = createMachine<SwipeActionsSchema>({
  props({ props }) {
    return {
      disabled: false,
      ...props,
      actions: props.actions ?? [],
      menuLabel: props.menuLabel ?? "",
    };
  },

  context({ bindable }) {
    return {
      side: bindable<SwipeActionsSide | null>(() => ({ defaultValue: null })),
      dragSide: bindable<SwipeActionsSide | null>(() => ({ defaultValue: null })),
    };
  },

  initialState() {
    return "closed";
  },

  effects: ["trackSwipe"],

  on: {
    "DRAG.SIDE": { actions: ["setDragSide"] },
    "ACTION.SELECT": { actions: ["select"] },
  },

  states: {
    closed: {
      on: {
        "SIDE.OPEN": {
          target: "open",
          actions: ["setSide", "rest", "announceOpen", "notifyOpen"],
        },
      },
    },
    open: {
      effects: ["trackDismiss", "trackScroll", "trackOthers"],
      on: {
        "SIDE.OPEN": [
          { guard: "isSameSide", actions: ["rest"] },
          { actions: ["setSide", "rest", "notifyOpen"] },
        ],
        "SIDE.CLOSE": {
          target: "closed",
          actions: ["rescueFocus", "clearSide", "rest", "notifyClose"],
        },
        "ACTION.SELECT": {
          target: "closed",
          actions: ["rescueFocus", "clearSide", "rest", "notifyClose", "select"],
        },
      },
    },
  },

  implementations: {
    guards: {
      isSameSide: ({ context, event }) =>
        event.type === "SIDE.OPEN" && event.side === context.get("side"),
    },

    actions: {
      setSide({ context, event }) {
        if (event.type === "SIDE.OPEN") context.set("side", event.side);
      },
      clearSide({ context }) {
        context.set("side", null);
      },
      setDragSide({ context, event }) {
        if (event.type === "DRAG.SIDE") context.set("dragSide", event.side);
      },
      rest(params) {
        const { event } = params;
        restOn(params, event.type === "SIDE.OPEN" ? event.side : null);
      },
      rescueFocus({ context, scope }) {
        const side = context.get("side");
        if (side === null) return;
        const group = getGroupEl(scope, side);
        const active = group?.ownerDocument.activeElement as HTMLElement | null | undefined;
        if (group !== null && contains(group, active)) {
          getTriggerEl(scope)?.focus({ preventScroll: true });
        }
      },
      select({ event, prop }) {
        if (event.type !== "ACTION.SELECT") return;
        const action = prop("actions").find((each) => each.key === event.key);
        if (action === undefined || action.disabled === true || prop("disabled")) return;
        action.onSelect?.();
      },
      announceOpen({ scope }) {
        const root = getRootEl(scope);
        const doc = root?.ownerDocument;
        const win = doc?.defaultView;
        if (doc === undefined || win === null || win === undefined) return;
        doc.dispatchEvent(new win.CustomEvent(OPENED, { detail: root }));
      },
      notifyOpen({ event, prop }) {
        if (event.type !== "SIDE.OPEN") return;
        prop("onOpenChange")?.({ open: true, side: event.side });
      },
      notifyClose({ prop }) {
        prop("onOpenChange")?.({ open: false, side: null });
      },
    },

    effects: {
      trackSwipe({ scope, send, prop, context }) {
        const root = getRootEl(scope);
        if (root === null) return;
        const controller = trackSwipe(root, {
          dir: () => prop("dir"),
          isDisabled: () => prop("disabled"),
          openSide: () => context.get("side"),
          groupOf: (side) => getGroupEl(scope, side),
          onSide: (side) => send({ type: "DRAG.SIDE", side }),
          onRelease: (side) => {
            send({ type: "DRAG.SIDE", side: null });
            if (side !== null) send({ type: "SIDE.OPEN", side });
            else send({ type: "SIDE.CLOSE" });
          },
        });
        controllers.set(root, controller);
        return () => {
          controllers.delete(root);
          controller.destroy();
        };
      },

      trackDismiss({ scope, send }) {
        return trackDismissableLayer(getRootEl(scope), {
          id: getRootId(scope),
          type: "popover",
          exclude: () => [getRootEl(scope)],
          dismissOnFocusOutside: false,
          onDismiss: () => send({ type: "SIDE.CLOSE" }),
        });
      },

      trackScroll({ scope, send }) {
        const doc = getRootEl(scope)?.ownerDocument;
        return addDomEvent(
          doc,
          "scroll",
          (event) => {
            const target = getEventTarget<Node>(event);
            const root = getRootEl(scope);
            if (target === null || root === null) return;
            if (target !== root && target.contains(root)) send({ type: "SIDE.CLOSE" });
          },
          { capture: true },
        );
      },

      trackOthers({ scope, send }) {
        const doc = getRootEl(scope)?.ownerDocument;
        if (doc === undefined) return;
        const onOpened = (event: Event): void => {
          if ((event as CustomEvent).detail !== getRootEl(scope)) send({ type: "SIDE.CLOSE" });
        };
        doc.addEventListener(OPENED, onOpened);
        return () => doc.removeEventListener(OPENED, onOpened);
      },
    },
  },
});
