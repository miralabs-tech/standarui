import { dataAttr } from "../../dom/attrs";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { parts } from "./board.anatomy";
import { getColumnTitleId, getRootId } from "./board.dom";
import type { BoardApi, BoardSchema, BoardStep } from "./board.types";

const KEY_STEPS: Readonly<Partial<Record<string, BoardStep>>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  Home: "home",
  End: "end",
};

export function connect<T extends PropTypes>(
  service: Service<BoardSchema>,
  normalize: NormalizeProps<T>,
): BoardApi<T> {
  const { prop, send, scope, context, state } = service;

  const columns = prop("columns");
  const disabled = prop("disabled");
  const move = context.get("move");
  const dragging = state.matches("dragging");

  const labelOf = (key: string): string =>
    columns.flatMap((column) => column.items).find((item) => item.key === key)?.label ?? "";

  const holds = (key: string): boolean =>
    state.matches("lifted") && context.get("move")?.key === key;

  return {
    columns,
    target: move === null ? null : { column: move.to.column, before: move.before },

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        id: getRootId(scope),
        role: "group",
        dir: prop("dir"),
        "data-dragging": dataAttr(move !== null),
        "data-disabled": dataAttr(disabled),
      }),

    getColumnProps: ({ key }): T["element"] =>
      normalize.element({
        ...parts.column.attrs,
        "aria-labelledby": getColumnTitleId(
          scope,
          columns.findIndex((column) => column.key === key),
        ),
        "data-board-column": getRootId(scope),
        "data-key": key,
        "data-over": dataAttr(move?.to.column === key),
      }),

    getColumnTitleProps: ({ key }): T["element"] =>
      normalize.element({
        ...parts.columnTitle.attrs,
        id: getColumnTitleId(
          scope,
          columns.findIndex((column) => column.key === key),
        ),
      }),

    getListProps: (): T["element"] => normalize.element({ ...parts.list.attrs }),

    getCardProps: ({ key }): T["element"] =>
      normalize.element({
        ...parts.card.attrs,
        "data-board": getRootId(scope),
        "data-key": key,
        "data-lifted": move?.key === key ? (dragging ? "pointer" : "keyboard") : undefined,
      }),

    getHandleProps: ({ key }): T["button"] =>
      normalize.button({
        ...parts.handle.attrs,
        type: "button",
        "aria-label": prop("moveLabel")(labelOf(key)),
        disabled,
        "data-disabled": dataAttr(disabled),
        style: { touchAction: "none" },
        // A click no pointer made: a screen reader's activation, or a gamepad's A.
        onClick(event) {
          if (event.defaultPrevented || event.detail !== 0) return;
          if (holds(key)) {
            send({ type: "CARD.DROP" });
            return;
          }
          (event.currentTarget as HTMLElement).focus();
          send({ type: "CARD.LIFT", key });
        },
        onKeyDown(event) {
          if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
          const activates = event.key === " " || event.key === "Enter";
          if (!holds(key)) {
            if (!activates) return;
            event.preventDefault();
            if (!event.repeat) send({ type: "CARD.LIFT", key });
            return;
          }
          if (event.key === "Tab") {
            send({ type: "CARD.CANCEL" });
            return;
          }
          const step = KEY_STEPS[event.key];
          if (step === undefined && !activates && event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          if (step !== undefined) send({ type: "CARD.STEP", step });
          else if (!activates) send({ type: "CARD.CANCEL" });
          else if (!event.repeat) send({ type: "CARD.DROP" });
        },
        onKeyUp(event) {
          // Firefox clicks a button on the release of Space whatever the press did.
          if (event.key === " ") event.preventDefault();
        },
        onBlur(event) {
          const node = event.currentTarget as HTMLElement;
          // A window or tab switch blurs the handle and leaves it the focused element.
          if ((node.getRootNode() as Document).activeElement === node) return;
          if (holds(key)) send({ type: "CARD.BLUR" });
        },
      }),

    getSlotProps: (): T["element"] =>
      normalize.element({
        ...parts.slot.attrs,
        "aria-hidden": "true",
        "data-board-slot": getRootId(scope),
      }),

    getGlyphProps: (): T["element"] => normalize.element({ ...parts.glyph.attrs }),
  };
}
