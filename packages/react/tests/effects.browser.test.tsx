import { clipReveal } from "@standarui/core/effects/clip-reveal";
import { magnetic } from "@standarui/core/effects/magnetic";
import { spotlight } from "@standarui/core/effects/spotlight";
import { createStagger } from "@standarui/core/effects/stagger";
import { type ReactNode, type Ref, StrictMode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { ButtonRoot } from "../src/components/button";
import { CardRoot } from "../src/components/card";
import { composeRefs } from "../src/compose-refs";
import { mount, unmountAll } from "./render-harness";

afterEach(() => {
  unmountAll();
  for (const node of document.head.querySelectorAll("style[data-test]")) node.remove();
});

const move = (node: Element): void => {
  const box = node.getBoundingClientRect();
  node.dispatchEvent(
    new PointerEvent("pointermove", {
      bubbles: true,
      pointerType: "mouse",
      clientX: box.right,
      clientY: box.bottom,
    }),
  );
};

const targets: [string, (ref: Ref<HTMLElement>) => ReactNode][] = [
  ["Button", (ref) => <ButtonRoot ref={ref as Ref<HTMLButtonElement>}>Send</ButtonRoot>],
  ["Card", (ref) => <CardRoot ref={ref as Ref<HTMLDivElement>}>Body</CardRoot>],
  ["div", (ref) => <div ref={ref as Ref<HTMLDivElement>}>Plain</div>],
];

describe("an effect given to ref", () => {
  it.each(targets)("works on a %s and leaves with it", (_name, render) => {
    const handle = mount(render(magnetic));
    const node = handle.container.firstElementChild as HTMLElement;
    move(node);
    expect(node.getAttribute("data-magnetic")).toBe("active");
    handle.render(<p />);
    expect(node.hasAttribute("data-magnetic")).toBe(false);
    expect(node.style.getPropertyValue("--sui-magnetic-x")).toBe("");
  });

  it("shares a node with another effect and the element's own ref", () => {
    const own: { current: HTMLElement | null } = { current: null };
    const handle = mount(
      <CardRoot ref={composeRefs(own as Ref<HTMLDivElement>, magnetic, spotlight)}>Body</CardRoot>,
    );
    const node = own.current as HTMLElement;
    move(node);
    expect(node.getAttribute("data-magnetic")).toBe("active");
    expect(node.getAttribute("data-spotlight")).toBe("pointer");
    handle.unmount();
    expect(own.current).toBeNull();
    expect(node.getAttributeNames().filter((name) => /magnetic|spotlight/.test(name))).toEqual([]);
  });

  it("moves to the node that replaces the first", () => {
    const handle = mount(<div key="a" ref={magnetic} />);
    const first = handle.container.firstElementChild as HTMLElement;
    handle.render(<section key="b" ref={magnetic} />);
    const second = handle.container.firstElementChild as HTMLElement;
    expect(first.hasAttribute("data-magnetic")).toBe(false);
    expect(second.getAttribute("data-magnetic")).toBe("idle");
  });

  it("still plays its entrance under StrictMode", () => {
    const style = document.createElement("style");
    style.dataset.test = "";
    style.textContent =
      "@keyframes t { from { opacity: 0 } } [data-reveal], [data-stagger] > li { animation: t 500ms }";
    document.head.append(style);
    const handle = mount(
      <StrictMode>
        <ul ref={composeRefs(createStagger(), clipReveal)}>
          <li>a</li>
        </ul>
      </StrictMode>,
    );
    const node = handle.container.firstElementChild as HTMLElement;
    expect(node.getAttribute("data-stagger")).toBe("in");
    expect(node.getAttribute("data-reveal")).toBe("in");
  });
});
