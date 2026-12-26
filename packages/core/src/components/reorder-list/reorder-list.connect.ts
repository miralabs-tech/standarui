import { dataAttr } from "../../dom/attrs";
import type { NormalizeProps, PropTypes } from "../../machine/prop-types";
import type { Service } from "../../machine/types";
import { parts } from "./reorder-list.anatomy";
import { getRootId } from "./reorder-list.dom";
import type { ReorderListApi, ReorderListButton, ReorderListSchema } from "./reorder-list.types";

export function connect<T extends PropTypes>(
  service: Service<ReorderListSchema>,
  normalize: NormalizeProps<T>,
): ReorderListApi<T> {
  const { prop, send, scope } = service;

  const items = prop("items");
  const disabled = prop("disabled");

  const button = (key: string, name: ReorderListButton): T["button"] => {
    const index = items.findIndex((item) => item.key === key);
    const label = items[index]?.label ?? "";
    const atEnd = name === "moveUp" ? index <= 0 : index >= items.length - 1;
    return normalize.button({
      ...parts[name].attrs,
      type: "button",
      "aria-label": prop(name === "moveUp" ? "moveUpLabel" : "moveDownLabel")(label),
      disabled: disabled || atEnd,
      onClick(event) {
        if (event.defaultPrevented) return;
        const own = event.currentTarget as HTMLElement;
        send({
          type: "ITEM.MOVE",
          key,
          button: name,
          focused: own.ownerDocument.activeElement === own,
        });
      },
    });
  };

  return {
    items,

    getRootProps: (): T["element"] =>
      normalize.element({
        ...parts.root.attrs,
        id: getRootId(scope),
        dir: prop("dir"),
        "data-disabled": dataAttr(disabled),
      }),

    getItemProps: ({ key }): T["element"] =>
      normalize.element({
        ...parts.item.attrs,
        "data-reorder-list": getRootId(scope),
        "data-key": key,
      }),

    getHandleProps: (): T["element"] =>
      normalize.element({
        ...parts.handle.attrs,
        "aria-hidden": "true",
        "data-disabled": dataAttr(disabled),
      }),

    getMoveUpProps: ({ key }): T["button"] => button(key, "moveUp"),
    getMoveDownProps: ({ key }): T["button"] => button(key, "moveDown"),
    getGlyphProps: (): T["element"] => normalize.element({ ...parts.glyph.attrs }),
  };
}
