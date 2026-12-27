import { getLiveAnnouncer } from "../../a11y/live-announcer";
import { resolveDir } from "../../dom/text-dir";
import { createMachine } from "../../machine/create-machine";
import type { Machine, MachineParams } from "../../machine/types";
import { pushEngageScope } from "../../nav";
import { getCardEl, getHandleEl, getRootEl, getSlotEl } from "./board.dom";
import { glide, glideBack, measureCards, SLOT_HEIGHT, trackBoardDrag } from "./board.drag";
import { beforeKey, findCard, othersIn, stepTarget } from "./board.math";
import type { BoardMove, BoardPhase, BoardPosition, BoardSchema, BoardStep } from "./board.types";

type Params = MachineParams<BoardSchema>;

const PAD_STEPS: Readonly<Partial<Record<string, BoardStep>>> = {
  moveUp: "up",
  moveDown: "down",
  moveLeft: "left",
  moveRight: "right",
  home: "home",
  end: "end",
};

function samePlace(a: BoardPosition, b: BoardPosition): boolean {
  return a.column === b.column && a.index === b.index;
}

function announce(
  { prop, scope }: Params,
  phase: BoardPhase,
  { key, label }: Pick<BoardMove, "key" | "label">,
  at: BoardPosition,
): void {
  const columns = prop("columns");
  const message = prop("announceMove")?.({
    phase,
    label,
    column: columns.find((column) => column.key === at.column)?.label ?? "",
    position: at.index + 1,
    total: othersIn(columns, at.column, key).length + 1,
  });
  if (message !== undefined) getLiveAnnouncer(scope.getDoc()).announce(message);
}

function retarget(params: Params, to: BoardPosition): void {
  const { context, prop } = params;
  const move = context.get("move");
  if (move === null || samePlace(move.to, to)) return;
  context.set("move", { ...move, to, before: beforeKey(prop("columns"), move.key, to) });
  announce(params, "moved", move, to);
}

export const machine: Machine<BoardSchema> = createMachine<BoardSchema>({
  props({ props }) {
    return {
      disabled: false,
      intents: null,
      ...props,
      columns: props.columns ?? [],
      moveLabel: props.moveLabel ?? (() => ""),
    };
  },

  context({ bindable }) {
    return {
      move: bindable<BoardMove | null>(() => ({ defaultValue: null })),
    };
  },

  refs() {
    return { pending: null, cancelDrag: null };
  },

  initialState() {
    return "idle";
  },

  effects: ["trackDrag"],

  watch({ prop, context, track, action }) {
    track(
      () => [
        JSON.stringify(
          prop("columns").map((column) => [column.key, column.items.map((item) => item.key)]),
        ),
      ],
      () => action(["settle"]),
    );
    track(
      () => [prop("disabled")],
      () => action(["abort"]),
    );
    track(
      () => [context.get("move")?.to.column, context.get("move")?.to.index],
      () => action(["reveal"]),
    );
  },

  states: {
    idle: {
      on: {
        "CARD.LIFT": { guard: "canLift", target: "lifted", actions: ["lift"] },
        "DRAG.START": { guard: "canLift", target: "dragging", actions: ["lift"] },
      },
    },

    lifted: {
      effects: ["captureIntents"],
      on: {
        "CARD.STEP": { actions: ["step"] },
        "CARD.DROP": { target: "idle", actions: ["drop"] },
        "CARD.CANCEL": { target: "idle", actions: ["cancel"] },
        "CARD.BLUR": { target: "idle", actions: ["cancel"] },
        "DRAG.START": { guard: "canLift", target: "dragging", actions: ["lift"] },
      },
    },

    dragging: {
      on: {
        "DRAG.OVER": { actions: ["over"] },
        "CARD.DROP": { target: "idle", actions: ["drop"] },
        "CARD.CANCEL": { target: "idle", actions: ["cancel"] },
      },
    },
  },

  implementations: {
    guards: {
      canLift: ({ prop, event }) =>
        !prop("disabled") &&
        (event.type === "CARD.LIFT" || event.type === "DRAG.START") &&
        findCard(prop("columns"), event.key) !== undefined,
    },

    actions: {
      lift(params) {
        const { event, prop, context, scope } = params;
        if (event.type !== "CARD.LIFT" && event.type !== "DRAG.START") return;
        const columns = prop("columns");
        const from = findCard(columns, event.key);
        if (from === undefined) return;
        const label =
          columns.find((column) => column.key === from.column)?.items[from.index]?.label ?? "";
        const move = {
          key: event.key,
          label,
          from,
          to: from,
          before: beforeKey(columns, event.key, from),
        };
        context.set("move", move);
        const root = getRootEl(scope);
        const card = root === null ? undefined : getCardEl(root, event.key);
        if (root !== null && card !== undefined) {
          root.style.setProperty(SLOT_HEIGHT, `${card.getBoundingClientRect().height}px`);
        }
        announce(params, "lifted", move, from);
      },

      step(params) {
        const { event, prop, context, scope } = params;
        const move = context.get("move");
        if (event.type !== "CARD.STEP" || move === null) return;
        const rtl = resolveDir(prop("dir"), getRootEl(scope)) === "rtl";
        retarget(params, stepTarget(prop("columns"), move.key, move.to, event.step, rtl));
      },

      over(params) {
        if (params.event.type === "DRAG.OVER") retarget(params, params.event.to);
      },

      drop(params) {
        const { event, prop, context, refs, state, scope } = params;
        const move = context.get("move");
        const root = getRootEl(scope);
        if (event.type !== "CARD.DROP" || move === null || root === null) return;
        context.set("move", null);
        root.style.removeProperty(SLOT_HEIGHT);
        const points = event.points ?? measureCards(root);
        const { key, from, to, before } = move;
        if (samePlace(from, to)) {
          glideBack(root, points, key);
          announce(params, "dropped", move, to);
          return;
        }
        const card = getCardEl(root, key);
        const focus =
          state.previous() === "lifted" ||
          (card !== undefined && scope.isActiveElement(getHandleEl(card)));
        refs.set("pending", { key, to, focus, points });
        prop("onMove")?.({ key, from, to, before });
      },

      cancel(params) {
        const { context, refs, scope, state } = params;
        const move = context.get("move");
        if (move === null) return;
        context.set("move", null);
        // Leaving the keyboard lift, a press may already be armed for the next drag.
        if (state.previous() === "dragging") refs.get("cancelDrag")?.();
        getRootEl(scope)?.style.removeProperty(SLOT_HEIGHT);
        announce(params, "cancelled", move, move.from);
      },

      settle(params) {
        const { prop, context, refs, scope, send } = params;
        const columns = prop("columns");
        const move = context.get("move");
        if (move !== null) {
          const from = findCard(columns, move.key);
          if (
            from?.column !== move.from.column ||
            !columns.some((column) => column.key === move.to.column)
          ) {
            send({ type: "CARD.CANCEL" });
          } else {
            const others = othersIn(columns, move.to.column, move.key);
            const found = move.before === null ? others.length : others.indexOf(move.before);
            const index = found < 0 ? Math.min(move.to.index, others.length) : found;
            const to = { column: move.to.column, index };
            context.set("move", { ...move, from, to, before: others[index] ?? null });
          }
        }
        const pending = refs.get("pending");
        refs.set("pending", null);
        const root = getRootEl(scope);
        if (pending === null || root === null) return;
        const at = findCard(columns, pending.key);
        const card = getCardEl(root, pending.key);
        if (at === undefined || card === undefined || !samePlace(at, pending.to)) return;
        if (pending.focus) getHandleEl(card)?.focus();
        glide(root, pending.points, pending.key);
        const label =
          columns.find((column) => column.key === at.column)?.items[at.index]?.label ?? "";
        announce(params, "dropped", { key: pending.key, label }, at);
      },

      abort({ prop, refs, send, state }) {
        if (!prop("disabled")) return;
        refs.get("cancelDrag")?.();
        if (!state.matches("idle")) send({ type: "CARD.CANCEL" });
      },

      reveal({ state, scope }) {
        if (!state.matches("lifted")) return;
        const root = getRootEl(scope);
        if (root !== null) getSlotEl(root)?.scrollIntoView({ block: "nearest", inline: "nearest" });
      },
    },

    effects: {
      trackDrag({ prop, refs, scope, send }) {
        const root = getRootEl(scope);
        if (root === null) return;
        const controller = trackBoardDrag(root, {
          isDisabled: () => prop("disabled"),
          onStart: (key) => send({ type: "DRAG.START", key }),
          onOver: (to) => send({ type: "DRAG.OVER", to }),
          onDrop: (points) => send({ type: "CARD.DROP", points }),
          onCancel: () => send({ type: "CARD.CANCEL" }),
        });
        refs.set("cancelDrag", controller.cancel);
        return () => {
          refs.set("cancelDrag", null);
          controller.destroy();
        };
      },

      captureIntents({ prop, send }) {
        const host = prop("intents");
        if (host === null) return;
        return pushEngageScope(
          {
            pushScope: (handler, options) =>
              host.pushScope(
                (event) => (event.source === "keyboard" ? "native" : handler(event)),
                options,
              ),
          },
          {
            onAdjust: (intent) => {
              const step = PAD_STEPS[intent];
              if (step !== undefined) send({ type: "CARD.STEP", step });
            },
            onRelease: (committed) => send({ type: committed ? "CARD.DROP" : "CARD.CANCEL" }),
          },
        );
      },
    },
  },
});
