import { type ReactNode, useEffect } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, inject, it, vi } from "vitest";
import { commands } from "vitest/browser";
import "../../../core/src/site/image-sphere.css";
import { emulateReducedMotion } from "../../../core/tests/reduced-motion";
import type { InputSystem } from "../../src/nav";
import { NavProvider, spatialPlugin, useInputSystem } from "../../src/nav";
import { ImageSphere, type ImageSphereProps } from "../../src/site/image-sphere";
import {
  expectNoAxeViolations,
  fire,
  mount,
  realKey,
  settle,
  twoFrames,
  unmountAll,
  waitFor,
} from "../render-harness";

type MouseStep = { type: "move" | "down" | "up"; x: number; y: number };

declare module "vitest" {
  interface ProvidedContext {
    headed: boolean;
  }
}

declare module "vitest/browser" {
  interface BrowserCommands {
    ariaSnapshot: (selector: string) => Promise<string>;
    emulatePrint: (media: "print" | null) => Promise<void>;
    mouse: (steps: readonly MouseStep[]) => Promise<void>;
  }
}

const getContext = HTMLCanvasElement.prototype.getContext;

const cannotDraw =
  !inject("headed") && document.createElement("canvas").getContext("webgl2") === null;

// A drawing is gone after the frame that made it, unless the context keeps it.
function keepDrawings(): void {
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind, options) {
    const kept = kind === "webgl2" ? { ...options, preserveDrawingBuffer: true } : options;
    return getContext.call(this, kind, kept);
  } as typeof getContext;
}

// A ResizeObserver that loops only says so on the window.
const errors = vi.fn((event: ErrorEvent) => event.preventDefault());

beforeEach(() => {
  keepDrawings();
  errors.mockClear();
  window.addEventListener("error", errors);
});

afterEach(async () => {
  window.removeEventListener("error", errors);
  unmountAll();
  document.body.replaceChildren();
  HTMLCanvasElement.prototype.getContext = getContext;
  vi.restoreAllMocks();
  await emulateReducedMotion(null);
  await commands.emulatePrint(null);
  expect(errors.mock.calls.map(([event]) => event.message)).toEqual([]);
});

// Eighteen images: 0 to 7 on the equator, 8 to 12 above it, 13 to 17 below it.
const COUNT = 18;
const PLAIN = 3;

function picture(color: string, width = 40, height = 40): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  context.fillStyle = color;
  context.fillRect(0, 0, width, height);
  return canvas.toDataURL();
}

const colorOf = (index: number): [number, number, number] => [
  index * 10 + 20,
  200 - index * 10,
  90,
];

const imageOf = (index: number): ReactNode => (
  <img src={picture(`rgb(${colorOf(index).join()})`)} alt="" />
);

const imagesOf = (count: number): ReactNode =>
  Array.from({ length: count }, (_, index) => {
    const key = `image-${index}`;
    return index === PLAIN ? (
      <div key={key}>
        {imageOf(index)}Title {index}
      </div>
    ) : (
      <a key={key} href={`#image-${index}`} tabIndex={0}>
        {imageOf(index)}Title {index}
      </a>
    );
  });

const sphere = (props: Partial<ImageSphereProps> = {}, count = COUNT): ReactNode => (
  <ImageSphere label="Projects" prevLabel="Previous" nextLabel="Next" {...props}>
    {props.children ?? imagesOf(count)}
  </ImageSphere>
);

interface Scene {
  readonly root: HTMLElement;
  readonly stage: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly list: HTMLElement;
  readonly prev: HTMLButtonElement;
  readonly next: HTMLButtonElement;
}

function parts(container: HTMLElement): Scene {
  const find = <E extends HTMLElement>(selector: string): E =>
    container.querySelector(selector) as E;
  return {
    root: find("[data-image-sphere]"),
    stage: find("[data-image-sphere-stage]"),
    canvas: find("[data-image-sphere-canvas]"),
    list: find("[data-image-sphere-list]"),
    prev: find("[data-image-sphere-prev]"),
    next: find("[data-image-sphere-next]"),
  };
}

const frame = (node: ReactNode, dir: "ltr" | "rtl" = "ltr", motion = "full"): ReactNode => (
  <div
    dir={dir}
    data-motion={motion}
    style={{ width: 300, ["--sui-image-sphere-duration" as string]: "0s" }}
  >
    {node}
  </div>
);

const items = ({ list }: Scene): HTMLElement[] => [...list.children] as HTMLElement[];

const currentOf = (at: Scene): number =>
  items(at).findIndex((item) => item.getAttribute("aria-current") === "true");

const linkOf = (at: Scene, index: number): HTMLAnchorElement =>
  items(at)[index]?.querySelector("a") as HTMLAnchorElement;

function pixel({ canvas }: Scene, x: number, y: number): number[] {
  const gl = canvas.getContext("webgl2") as WebGL2RenderingContext;
  const found = new Uint8Array(4);
  const ratio = canvas.width / canvas.clientWidth;
  gl.readPixels(
    Math.round(x * ratio),
    Math.round((canvas.clientHeight - y) * ratio),
    1,
    1,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    found,
  );
  return [...found];
}

function expectAt(at: Scene, x: number, y: number, index: number): void {
  const found = pixel(at, x, y);
  for (const [channel, value] of [...colorOf(index), 255].entries()) {
    expect(Math.abs((found[channel] as number) - value)).toBeLessThanOrEqual(3);
  }
}

const expectFront = (at: Scene, index: number): Promise<void> =>
  waitFor(() => expectAt(at, 150, 150, index));

async function scene(node: ReactNode = sphere(), dir: "ltr" | "rtl" = "ltr"): Promise<Scene> {
  const at = parts(mount(frame(node, dir)).container);
  await waitFor(() => expect(pixel(at, 150, 150)[3]).toBe(255));
  return at;
}

const middleOf = (at: Scene): { x: number; y: number } => {
  const box = at.canvas.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

async function press(at: Scene, x: number, y: number): Promise<void> {
  const middle = middleOf(at);
  const point = { x: middle.x + x, y: middle.y + y };
  await commands.mouse([
    { type: "move", ...point },
    { type: "down", ...point },
    { type: "up", ...point },
  ]);
  await settle();
}

async function drag(at: Scene, x: number, y: number, release = true): Promise<void> {
  const middle = middleOf(at);
  const steps = Array.from({ length: 5 }, (_, index): MouseStep => {
    const share = (index + 1) / 5;
    return { type: "move", x: middle.x + x * share, y: middle.y + y * share };
  });
  await commands.mouse([{ type: "move", ...middle }, { type: "down", ...middle }, ...steps]);
  if (!release) return;
  // Held still: a release without speed goes to the image that faces.
  await new Promise((resolve) => setTimeout(resolve, 120));
  await commands.mouse([{ type: "up", x: middle.x + x, y: middle.y + y }]);
  await settle();
}

function expectList(at: Scene): void {
  expect(getComputedStyle(at.canvas).display).toBe("none");
  expect(getComputedStyle(at.prev).display).toBe("none");
  expect(getComputedStyle(at.next).display).toBe("none");
  for (const item of items(at)) {
    expect(getComputedStyle(item).opacity).toBe("1");
    expect(getComputedStyle(item.querySelector("img") as HTMLElement).opacity).toBe("1");
  }
}

describe.skipIf(cannotDraw)("image sphere", () => {
  it.each(["full", "reduced"])("is axe clean with motion %s", async (motion) => {
    const handle = mount(frame(sphere(), "ltr", motion));
    await twoFrames();
    await expectNoAxeViolations(handle.container);
  });

  it("has every image read once, and the one that faces says so", async () => {
    const at = await scene();
    at.root.id = "image-sphere";
    const snapshot = await commands.ariaSnapshot("#image-sphere");
    expect(snapshot).toContain('group "Projects"');
    expect(snapshot).toContain('button "Previous"');
    expect(snapshot).toContain('button "Next"');
    expect(snapshot.split('link "Title 12"')).toHaveLength(2);
    expect(snapshot.split("listitem")).toHaveLength(COUNT + 1);
    expect(items(at).filter((item) => item.hasAttribute("aria-current"))).toHaveLength(1);
    expect(currentOf(at)).toBe(0);
  });

  it("is a list on the server, then the sphere, without a hydration warning", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(frame(sphere()));
    const at = parts(container);
    expect(at.root.getAttribute("data-image-sphere")).toBe("list");
    expectList(at);
    let root: ReturnType<typeof hydrateRoot> | undefined;
    fire(() => {
      root = hydrateRoot(container, frame(sphere()));
    });
    expect(at.root.getAttribute("data-image-sphere")).toBe("sphere");
    expect(errors).not.toHaveBeenCalled();
    fire(() => root?.unmount());
  });

  it("draws the image that faces, with its neighbours around it", async () => {
    const at = await scene();
    expectAt(at, 150, 150, 0);
    expectAt(at, 260, 150, 1);
    expectAt(at, 40, 150, 7);
    expectAt(at, 150, 40, 8);
    expectAt(at, 150, 260, 13);
    expect(pixel(at, 3, 3)).toEqual([0, 0, 0, 0]);
  });

  it("follows the writing direction", async () => {
    const at = await scene(sphere(), "rtl");
    expectAt(at, 40, 150, 1);
    fire(() => at.next.focus());
    await realKey("{ArrowLeft}");
    expect(currentOf(at)).toBe(1);
    await expectFront(at, 1);
  });

  it("starts on the default image, and the buttons go round", async () => {
    const onIndexChange = vi.fn();
    const at = await scene(sphere({ defaultIndex: 17, onIndexChange }));
    expectAt(at, 150, 150, 17);
    fire(() => at.next.click());
    expect(currentOf(at)).toBe(0);
    await expectFront(at, 0);
    fire(() => at.prev.click());
    await expectFront(at, 17);
    expect(onIndexChange.mock.calls).toEqual([[{ index: 0 }], [{ index: 17 }]]);
  });

  it("leaves a controlled index to the app", async () => {
    const onIndexChange = vi.fn();
    const handle = mount(frame(sphere({ index: 2, onIndexChange })));
    const at = parts(handle.container);
    await expectFront(at, 2);
    fire(() => at.next.click());
    expect(onIndexChange).toHaveBeenCalledExactlyOnceWith({ index: 3 });
    expect(currentOf(at)).toBe(2);
    handle.render(frame(sphere({ index: 5, onIndexChange })));
    await expectFront(at, 5);
  });

  it("turns with the arrow keys, and leaves the key to the page at the edge", async () => {
    const at = await scene();
    const kept: boolean[] = [];
    const listen = (event: KeyboardEvent): void => void kept.push(event.defaultPrevented);
    window.addEventListener("keydown", listen);
    fire(() => at.next.focus());
    await realKey("{ArrowRight}");
    expect(currentOf(at)).toBe(1);
    await realKey("{ArrowLeft}");
    await realKey("{ArrowLeft}");
    expect(currentOf(at)).toBe(7);
    await realKey("{ArrowRight}");
    await realKey("{ArrowUp}");
    expect(currentOf(at)).toBe(8);
    await expectFront(at, 8);
    await realKey("{ArrowUp}");
    expect(currentOf(at)).toBe(8);
    await realKey("{ArrowDown}");
    await realKey("{ArrowDown}");
    expect(currentOf(at)).toBe(13);
    window.removeEventListener("keydown", listen);
    expect(kept).toEqual([true, true, true, true, true, false, true, true]);
  });

  it("moves one image for one gamepad move under NavProvider", async () => {
    let input: InputSystem | null = null;
    function Capture(): ReactNode {
      const system = useInputSystem();
      useEffect(() => {
        input = system;
      }, [system]);
      return null;
    }
    const at = await scene(
      <NavProvider plugins={[spatialPlugin({ mode: "app" })]}>
        <Capture />
        {sphere()}
      </NavProvider>,
    );
    fire(() => at.next.focus());
    for (const [intent, index] of [
      ["moveRight", 1],
      ["moveLeft", 0],
      ["moveDown", 13],
      ["moveUp", 0],
    ] as const) {
      fire(() => (input as InputSystem | null)?.emit({ intent, source: "gamepad" }));
      await settle();
      expect(currentOf(at)).toBe(index);
    }
  });

  it("brings the image whose link takes the focus to the front", async () => {
    const onIndexChange = vi.fn();
    const at = await scene(sphere({ onIndexChange }));
    fire(() => linkOf(at, 1).focus());
    await expectFront(at, 1);
    expect(getComputedStyle(items(at)[1] as HTMLElement).opacity).toBe("1");
    expect(getComputedStyle(items(at)[0] as HTMLElement).opacity).toBe("0");
    expect(onIndexChange).toHaveBeenCalledExactlyOnceWith({ index: 1 });
  });

  it("never leaves the focus on a hidden title", async () => {
    const onIndexChange = vi.fn();
    const at = await scene(sphere({ onIndexChange }));
    fire(() => linkOf(at, 1).focus());
    await realKey("{ArrowRight}");
    expect(document.activeElement).toBe(linkOf(at, 2));
    await realKey("{ArrowRight}");
    expect(currentOf(at)).toBe(PLAIN);
    expect(document.activeElement).toBe(at.stage);
    await realKey("{ArrowRight}");
    expect(document.activeElement).toBe(linkOf(at, 4));
    expect(onIndexChange.mock.calls.map(([details]) => details.index)).toEqual([1, 2, 3, 4]);
  });

  it("brings a clicked image to the front, and a click on the one that faces follows its link", async () => {
    const onIndexChange = vi.fn();
    const at = await scene(sphere({ onIndexChange }));
    const followed: string[] = [];
    at.list.addEventListener("click", (event) => {
      followed.push((event.target as Element).closest("a")?.hash ?? "");
      event.preventDefault();
    });
    await press(at, 110, 0);
    expect(currentOf(at)).toBe(1);
    expect(followed).toEqual([]);
    await expectFront(at, 1);
    await press(at, 0, 0);
    expect(followed).toEqual(["#image-1"]);
    await press(at, 147, 147);
    expect(onIndexChange).toHaveBeenCalledExactlyOnceWith({ index: 1 });
  });

  it("turns under a drag, stops on the nearest image, and follows no link", async () => {
    const at = await scene();
    const followed = vi.fn((event: Event) => event.preventDefault());
    at.list.addEventListener("click", followed);
    await drag(at, -110, 0);
    expect(currentOf(at)).toBe(1);
    await expectFront(at, 1);
    await drag(at, 0, 110);
    expect(items(at)[currentOf(at)]?.textContent).toMatch(/^Title (8|9|10|11|12)$/);
    expect(followed).not.toHaveBeenCalled();
  });

  it("goes back when a drag ends too soon", async () => {
    const onIndexChange = vi.fn();
    const at = await scene(sphere({ onIndexChange }));
    await drag(at, -30, 0);
    await expectFront(at, 0);
    await waitFor(() => expectAt(at, 260, 150, 1));
    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it("follows the pointer while it is held", async () => {
    const at = await scene();
    await drag(at, -110, 0, false);
    await waitFor(() => expectAt(at, 150, 150, 1));
    expect(currentOf(at)).toBe(0);
    await commands.mouse([{ type: "up", ...middleOf(at) }]);
  });

  it("takes the time of its duration, and draws nothing at rest", async () => {
    const handle = mount(
      <div style={{ ["--sui-image-sphere-duration" as string]: "300ms" }}>{frame(sphere())}</div>,
    );
    const outer = handle.container.querySelector("[data-motion]") as HTMLElement;
    outer.style.removeProperty("--sui-image-sphere-duration");
    const at = parts(handle.container);
    await expectFront(at, 0);
    await twoFrames();
    const draws = vi.spyOn(WebGL2RenderingContext.prototype, "clear");
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(draws).not.toHaveBeenCalled();
    fire(() => at.next.click());
    await expectFront(at, 1);
    await waitFor(() => expectAt(at, 40, 150, 0));
    expect(draws.mock.calls.length).toBeGreaterThan(2);
    await new Promise((resolve) => setTimeout(resolve, 350));
    draws.mockClear();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(draws).not.toHaveBeenCalled();
  });

  it("puts the image to press over its drawing", async () => {
    const at = await scene();
    const image = items(at)[0]?.querySelector("img") as HTMLElement;
    const [box, middle] = [image.getBoundingClientRect(), middleOf(at)];
    expect(box.x + box.width / 2).toBeCloseTo(middle.x, 0);
    expect(box.y + box.height / 2).toBeCloseTo(middle.y, 0);
    expectAt(at, 150 + box.width / 2 - 3, 150, 0);
    expect(pixel(at, 150 + box.width / 2 + 3, 150)[3]).toBeLessThan(255);
  });

  it.each([1, 2])(
    "keeps its width in a container that fits its content, at %s px a dot",
    async (ratio) => {
      vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(ratio);
      const handle = mount(
        <div style={{ width: 2000 }}>
          <div data-motion="full" style={{ display: "inline-block" }}>
            {sphere()}
          </div>
        </div>,
      );
      const at = parts(handle.container);
      await waitFor(() => expect(at.canvas.width).toBe(ratio * at.canvas.clientWidth));
      await twoFrames();
      expect(at.canvas.clientWidth).toBe(300);
      expect(at.canvas.clientHeight).toBe(300);
    },
  );

  it("draws again when a tuning value changes", async () => {
    const at = await scene();
    const behind = pixel(at, 74, 150)[3] as number;
    expect(behind).toBeGreaterThan(0);
    expect(behind).toBeLessThan(255);
    at.root.style.setProperty("--sui-image-sphere-back", "0");
    await waitFor(() => expect(pixel(at, 74, 150)[3]).toBe(0));
    at.root.style.setProperty("--sui-image-sphere-gap", "60px");
    await waitFor(() => expect(pixel(at, 150, 85)[3]).toBe(0));
  });

  it("takes the images the app adds and removes", async () => {
    const handle = mount(frame(sphere({ defaultIndex: 4 }, 5)));
    const at = parts(handle.container);
    await expectFront(at, 4);
    handle.render(frame(sphere({ defaultIndex: 4 }, 3)));
    await expectFront(at, 1);
    handle.render(frame(sphere({ defaultIndex: 4, children: [] })));
    await waitFor(() => expect(pixel(at, 150, 150)[3]).toBe(0));
    handle.render(frame(sphere({ defaultIndex: 4 })));
    await expectFront(at, 4);
  });

  it("draws an image that changes its source", async () => {
    const at = await scene();
    const image = items(at)[0]?.querySelector("img") as HTMLImageElement;
    image.src = picture("rgb(0, 0, 255)");
    await waitFor(() => expect(pixel(at, 150, 150).slice(0, 3)).toEqual([0, 0, 255]));
  });

  it("is a list under reduced motion and in print, where the keys do nothing", async () => {
    const handle = mount(frame(sphere(), "ltr", "reduced"));
    const at = parts(handle.container);
    await twoFrames();
    expectList(at);
    fire(() => linkOf(at, 0).focus());
    await realKey("{ArrowRight}");
    expect(document.activeElement).toBe(linkOf(at, 0));
    handle.container.querySelector("[data-motion]")?.setAttribute("data-motion", "full");
    await expectFront(at, 0);
    handle.container.querySelector("[data-motion]")?.removeAttribute("data-motion");
    await emulateReducedMotion("reduce");
    expectList(at);
    await emulateReducedMotion(null);
    await commands.emulatePrint("print");
    expectList(at);
  });

  it("goes back to the list, and says why, when an image cannot be read", async () => {
    const said = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(WebGL2RenderingContext.prototype, "texImage2D").mockImplementation(() => {
      throw new DOMException("tainted", "SecurityError");
    });
    const at = parts(mount(frame(sphere())).container);
    await waitFor(() => expect(at.root.getAttribute("data-image-sphere")).toBe("list"));
    await twoFrames();
    expectList(at);
    expect(said).toHaveBeenCalledOnce();
    expect(said.mock.calls[0]?.[0]).toContain('crossorigin="anonymous"');
  });

  it("shows the list when a lost context is not restored in time", async () => {
    const at = await scene();
    const gl = at.canvas.getContext("webgl2") as WebGL2RenderingContext;
    const loss = gl.getExtension("WEBGL_lose_context") as WEBGL_lose_context;
    const lose = async (): Promise<void> => {
      const lost = new Promise((resolve) =>
        at.canvas.addEventListener("webglcontextlost", resolve, { once: true }),
      );
      loss.loseContext();
      await lost;
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    await lose();
    loss.restoreContext();
    await waitFor(() => expect(gl.isContextLost()).toBe(false));
    await new Promise((resolve) => setTimeout(resolve, 2200));
    expect(at.root.getAttribute("data-image-sphere")).toBe("sphere");
    await lose();
    await waitFor(() => expect(at.root.getAttribute("data-image-sphere")).toBe("list"));
    expectList(at);
  });

  it("waits for the page to be shown before it gives a lost context up", async () => {
    const at = await scene();
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    const gl = at.canvas.getContext("webgl2") as WebGL2RenderingContext;
    (gl.getExtension("WEBGL_lose_context") as WEBGL_lose_context).loseContext();
    await new Promise((resolve) => setTimeout(resolve, 2200));
    expect(at.root.getAttribute("data-image-sphere")).toBe("sphere");
    hidden.mockReturnValue(false);
    await new Promise((resolve) => setTimeout(resolve, 2200));
    expect(at.root.getAttribute("data-image-sphere")).toBe("list");
  });

  it.each(["before", "after"])(
    "goes back to the list when a crossorigin image is refused %s the canvas",
    async (when) => {
      const said = vi.spyOn(console, "warn").mockImplementation(() => {});
      const node = frame(
        <ImageSphere label="Projects" prevLabel="Previous" nextLabel="Next">
          <img src={picture("red")} alt="" />
          <img
            src={when === "before" ? "data:image/png;base64,AAAA" : picture("blue")}
            crossOrigin="anonymous"
            alt=""
          />
        </ImageSphere>,
      );
      const container = document.createElement("div");
      document.body.append(container);
      container.innerHTML = renderToString(node);
      const at = parts(container);
      const image = at.list.querySelectorAll("img")[1] as HTMLImageElement;
      await waitFor(() => expect(image.complete).toBe(true));
      let root: ReturnType<typeof hydrateRoot> | undefined;
      fire(() => {
        root = hydrateRoot(container, node);
      });
      if (when === "after") {
        expect(at.root.getAttribute("data-image-sphere")).toBe("sphere");
        image.src = "data:image/png;base64,AAAA";
      }
      await waitFor(() => expect(at.root.getAttribute("data-image-sphere")).toBe("list"));
      expect(said).toHaveBeenCalledOnce();
      expect(said.mock.calls[0]?.[0]).toContain("data:image/png;base64,AAAA");
      expect(said.mock.calls[0]?.[0]).toContain('crossorigin="anonymous"');
      fire(() => root?.unmount());
    },
  );

  it("keeps drawing when a broken image has no crossorigin", async () => {
    const at = await scene();
    const image = at.list.querySelectorAll("img")[1] as HTMLImageElement;
    const failed = new Promise((resolve) =>
      image.addEventListener("error", resolve, { once: true }),
    );
    image.src = "data:image/png;base64,AAAA";
    await failed;
    await settle();
    expect(at.root.getAttribute("data-image-sphere")).toBe("sphere");
  });

  it("draws again after a lost context", async () => {
    const at = await scene();
    const gl = at.canvas.getContext("webgl2") as WebGL2RenderingContext;
    const loss = gl.getExtension("WEBGL_lose_context") as WEBGL_lose_context;
    const lost = new Promise((resolve) =>
      at.canvas.addEventListener("webglcontextlost", resolve, { once: true }),
    );
    loss.loseContext();
    await lost;
    await new Promise((resolve) => setTimeout(resolve, 0));
    loss.restoreContext();
    await waitFor(() => expect(gl.isContextLost()).toBe(false));
    await expectFront(at, 0);
  });
});

describe("image sphere, without WebGL", () => {
  it("stays a list", async () => {
    HTMLCanvasElement.prototype.getContext = (() => null) as typeof getContext;
    const at = parts(
      mount(<div data-motion="full">{sphere({ children: <p>Alone</p> })}</div>).container,
    );
    await twoFrames();
    expect(at.root.getAttribute("data-image-sphere")).toBe("list");
    expect(getComputedStyle(at.canvas).display).toBe("none");
    expect(items(at)[0]?.hasAttribute("aria-current")).toBe(false);
  });
});
