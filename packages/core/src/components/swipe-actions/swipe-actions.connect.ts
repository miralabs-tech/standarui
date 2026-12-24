import { dataAttr } from "../../dom/attrs";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { parts } from "./swipe-actions.anatomy";
import { getGroupId, getRootId, getTriggerId } from "./swipe-actions.dom";
import type { SwipeActionsApi, SwipeActionsSchema } from "./swipe-actions.types";

export function connect<T extends PropTypes>(
  service: Service<SwipeActionsSchema>,
  normalize: NormalizeProps<T>,
): SwipeActionsApi<T> {
  const { state, context, prop, send, scope } = service;

  const open = state.matches("open");
  const openSide = context.get("side");
  const side = context.get("dragSide") ?? openSide;
  const actions = prop("actions");
  const disabled = prop("disabled");

  return {
    open,
    side,
    actions,
    menuLabel: prop("menuLabel"),

    openSide(next): void {
      if (!disabled) send({ type: "SIDE.OPEN", side: next });
    },
    close(): void {
      send({ type: "SIDE.CLOSE" });
    },
    select(key): void {
      send({ type: "ACTION.SELECT", key });
    },

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        id: getRootId(scope),
        dir: prop("dir"),
        "data-state": open ? "open" : "closed",
        "data-side": side ?? undefined,
        "data-disabled": dataAttr(disabled),
      }),

    getContentProps: (): T["element"] =>
      normalize.element({
        ...parts.content.attrs,
        onClick(event) {
          if (event.defaultPrevented || !open) return;
          send({ type: "SIDE.CLOSE" });
        },
      }),

    getGroupProps: ({ side: own }): T["element"] => {
      const shown = open && openSide === own;
      return normalize.element({
        ...parts.group.attrs,
        id: getGroupId(scope, own),
        "data-side": own,
        inert: !shown,
        "aria-hidden": shown ? undefined : "true",
      });
    },

    getActionProps: ({ key }): T["button"] => {
      const action = actions.find((each) => each.key === key);
      return normalize.button({
        ...parts.action.attrs,
        type: "button",
        "data-key": key,
        "data-side": action?.side,
        "data-destructive": dataAttr(action?.destructive),
        disabled: disabled || action?.disabled === true,
        onClick(event) {
          if (event.defaultPrevented) return;
          send({ type: "ACTION.SELECT", key });
        },
      });
    },

    getTriggerProps: (): T["button"] =>
      normalize.button({
        ...parts.trigger.attrs,
        id: getTriggerId(scope),
        type: "button",
        "aria-label": prop("menuLabel"),
        disabled,
      }),
  };
}
