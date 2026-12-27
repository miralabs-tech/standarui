import { getLiveAnnouncer } from "../../a11y/live-announcer";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { getItemEls, getRootEl } from "./reorder-list.dom";
import {
  glide,
  measureTops,
  type ReorderDragController,
  trackReorderDrag,
} from "./reorder-list.drag";
import { moveKey } from "./reorder-list.math";
import type { ReorderListButton, ReorderListSchema } from "./reorder-list.types";

const controllers = new WeakMap<HTMLElement, ReorderDragController>();

function reorder(
  { prop }: MachineParams<ReorderListSchema>,
  key: string,
  from: number,
  to: number,
): void {
  const keys = moveKey(
    prop("items").map((item) => item.key),
    from,
    to,
  );
  prop("onReorder")?.({ keys, key, from, to });
}

function focusButton(item: HTMLElement, button: ReorderListButton): void {
  const find = (name: ReorderListButton): HTMLButtonElement | null =>
    item.querySelector(
      `[data-part~="reorder-list:${name === "moveUp" ? "move-up" : "move-down"}"]`,
    );
  const own = find(button);
  const other = find(button === "moveUp" ? "moveDown" : "moveUp");
  (own?.disabled === false ? own : other)?.focus();
}

export const machine: Machine<ReorderListSchema> = createMachine<ReorderListSchema>({
  props({ props }) {
    return {
      disabled: false,
      ...props,
      items: props.items ?? [],
      moveUpLabel: props.moveUpLabel ?? (() => ""),
      moveDownLabel: props.moveDownLabel ?? (() => ""),
    };
  },

  refs() {
    return { pending: null };
  },

  initialState() {
    return "idle";
  },

  effects: ["trackDrag"],

  watch({ prop, track, action }) {
    track(
      () => [
        prop("items")
          .map((item) => item.key)
          .join("\u0000"),
      ],
      () => action(["settle"]),
    );
  },

  on: {
    "ITEM.MOVE": { actions: ["move"] },
  },

  states: { idle: {} },

  implementations: {
    actions: {
      move(params) {
        const { event, prop, refs, scope } = params;
        if (event.type !== "ITEM.MOVE" || prop("disabled")) return;
        const from = prop("items").findIndex((item) => item.key === event.key);
        const to = from + (event.button === "moveUp" ? -1 : 1);
        if (from < 0 || to < 0 || to >= prop("items").length) return;
        const root = getRootEl(scope);
        refs.set("pending", {
          key: event.key,
          to,
          button: event.focused ? event.button : null,
          tops: root === null ? new Map() : measureTops(root),
        });
        reorder(params, event.key, from, to);
      },

      settle({ prop, refs, scope }) {
        const root = getRootEl(scope);
        if (root === null) return;
        controllers.get(root)?.cancel();
        const pending = refs.get("pending");
        refs.set("pending", null);
        if (pending === null) return;
        const items = prop("items");
        const position = items.findIndex((item) => item.key === pending.key);
        const item = items[position];
        if (item === undefined || position !== pending.to) return;
        const node = getItemEls(root).find((each) => each.dataset.key === pending.key);
        if (node !== undefined && pending.button !== null) focusButton(node, pending.button);
        glide(root, pending.tops, pending.key);
        const message = prop("announceMove")?.({
          label: item.label,
          position: position + 1,
          total: items.length,
        });
        if (message !== undefined) getLiveAnnouncer(scope.getDoc()).announce(message);
      },
    },

    effects: {
      trackDrag(params) {
        const { prop, refs, scope } = params;
        const root = getRootEl(scope);
        if (root === null) return;
        const controller = trackReorderDrag(root, {
          isDisabled: () => prop("disabled"),
          onDrop({ key, from, to, tops }) {
            if (prop("disabled")) {
              glide(root, tops, key);
              return;
            }
            refs.set("pending", { key, to, button: null, tops });
            reorder(params, key, from, to);
          },
        });
        controllers.set(root, controller);
        return () => {
          controllers.delete(root);
          controller.destroy();
        };
      },
    },
  },
});
