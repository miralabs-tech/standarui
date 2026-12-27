import { type ReactNode, useEffect } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, inject, it, vi } from "vitest";
import { commands } from "vitest/browser";
import "../../../core/src/site/image-tunnel.css";
import { emulateReducedMotion } from "../../../core/tests/reduced-motion";
import type { InputSystem } from "../../src/nav";
import { NavProvider, useInputSystem } from "../../src/nav";
import { ImageTunnel } from "../../src/site/image-tunnel";
import {
  expectNoAxeViolations,
  fire,
  mount,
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
  window.scrollTo(0, 0);
  HTMLCanvasElement.prototype.getContext = getContext;
  vi.restoreAllMocks();
  await emulateReducedMotion(null);
  await commands.emulatePrint(null);
  expect(errors.mock.calls.map(([event]) => event.message)).toEqual([]);
});

const COUNT = 12;
const PLAIN = 3;
const STEP = 100;
const HEIGHT = 300;

const COLORS: readonly (readonly [number, number, number])[] = [
  [240, 40, 40],
  [40, 240, 40],
  [40, 40, 240],
  [240, 240, 40],
  [40, 240, 240],
  [240, 40, 240],
  [240, 140, 40],
  [40, 240, 140],
  [140, 40, 240],
  [140, 240, 40],
  [40, 140, 240],
  [240, 40, 140],
];

function picture(color: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = 40;
  canvas.height = 40;
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  context.fillStyle = color;
  context.fillRect(0, 0, 40, 40);
  return canvas.toDataURL();
}

const imageOf = (index: number): ReactNode => (
  <img src={picture(`rgb(${COLORS[index]?.join()})`)} alt="" />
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

const tunnel = (count = COUNT): ReactNode => (
  <ImageTunnel label="Projects">{imagesOf(count)}</ImageTunnel>
);

interface Scene {
  readonly root: HTMLElement;
  readonly stage: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly list: HTMLElement;
}

function parts(container: HTMLElement): Scene {
  const find = <E extends HTMLElement>(selector: string): E =>
    container.querySelector(selector) as E;
  return {
    root: find("[data-image-tunnel]"),
    stage: find("[data-image-tunnel-stage]"),
    canvas: find("[data-image-tunnel-canvas]"),
    list: find("[data-image-tunnel-list]"),
  };
}

const frame = (node: ReactNode, motion = "full"): ReactNode => (
  <div
    data-motion={motion}
    style={{
      width: 300,
      ["--sui-image-tunnel-height" as string]: `${HEIGHT}px`,
      ["--sui-image-tunnel-step" as string]: `${STEP}px`,
    }}
  >
    <div style={{ height: 1200 }} />
    {node}
    <div style={{ height: 2000 }} />
  </div>
);

const items = ({ list }: Scene): HTMLElement[] => [...list.children] as HTMLElement[];

const currentOf = (at: Scene): number =>
  items(at).findIndex((item) => item.getAttribute("aria-current") === "true");

const linkOf = (at: Scene, index: number): HTMLAnchorElement =>
  items(at)[index]?.querySelector("a") as HTMLAnchorElement;

const opacities = (at: Scene): string[] => items(at).map((item) => getComputedStyle(item).opacity);

const onlyShows = (index: number, count = COUNT): string[] =>
  Array.from({ length: count }, (_, at) => (at === index ? "1" : "0"));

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

// In the pixels of the stage, where the canvas starts too.
function boxOf(at: Scene, index: number): { x: number; y: number; left: number; right: number } {
  const shape = items(at)[index]?.style.getPropertyValue("--sui-image-tunnel-shape") ?? "";
  const numbers = [...shape.matchAll(/(-?[\d.]+)px/g)].map((found) => Number(found[1]));
  expect(numbers).toHaveLength(8);
  const across = numbers.filter((_, at) => at % 2 === 0);
  const down = numbers.filter((_, at) => at % 2 === 1);
  const [left, right] = [Math.min(...across), Math.max(...across)];
  return { x: (left + right) / 2, y: (Math.min(...down) + Math.max(...down)) / 2, left, right };
}

const middleOf = (at: Scene, index: number): number[] => {
  const { x, y } = boxOf(at, index);
  return pixel(at, x, y);
};

// A far image is faded: the color is compared once the alpha is taken out of it.
function expectColor(at: Scene, index: number): void {
  const found = middleOf(at, index);
  const alpha = found[3] as number;
  expect(alpha).toBeGreaterThan(50);
  for (const [channel, value] of (COLORS[index] as readonly number[]).entries()) {
    expect(Math.abs(((found[channel] as number) * 255) / alpha - value)).toBeLessThanOrEqual(8);
  }
}

function scrollToImage(at: Scene, index: number): void {
  window.scrollTo(0, at.root.getBoundingClientRect().top + window.scrollY + STEP * index);
}

async function reach(at: Scene, index: number): Promise<void> {
  scrollToImage(at, index);
  await waitFor(() => expect(currentOf(at)).toBe(index));
}

async function drawn(at: Scene): Promise<Scene> {
  scrollToImage(at, 0);
  await waitFor(() => expect(middleOf(at, 0)[3]).toBe(255));
  return at;
}

const scene = (node: ReactNode = tunnel()): Promise<Scene> =>
  drawn(parts(mount(frame(node)).container));

async function press(at: Scene, x: number, y: number): Promise<void> {
  const box = at.stage.getBoundingClientRect();
  const point = { x: box.x + x, y: box.y + y };
  await commands.mouse([
    { type: "move", ...point },
    { type: "down", ...point },
  ]);
  // As long as a hand holds it: the press gives the focus to the link before the release.
  await new Promise((resolve) => setTimeout(resolve, 120));
  await commands.mouse([{ type: "up", ...point }]);
  await settle();
}

function expectList(at: Scene): void {
  expect(getComputedStyle(at.canvas).display).toBe("none");
  expect(getComputedStyle(at.stage).position).toBe("static");
  expect(at.root.getBoundingClientRect().height).toBeCloseTo(
    at.list.getBoundingClientRect().height,
    0,
  );
  for (const item of items(at)) {
    expect(getComputedStyle(item).opacity).toBe("1");
    expect(getComputedStyle(item.querySelector("img") as HTMLElement).opacity).toBe("1");
  }
}

const sleep = (time: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, time));

describe.skipIf(cannotDraw)("image tunnel", () => {
  it.each(["full", "reduced"])("is axe clean with motion %s", async (motion) => {
    const handle = mount(frame(tunnel(), motion));
    await twoFrames();
    await expectNoAxeViolations(handle.container);
  });

  it("has every image read once, and the one that is reached says so", async () => {
    const at = await scene();
    at.root.id = "image-tunnel";
    const snapshot = await commands.ariaSnapshot("#image-tunnel");
    expect(snapshot).toContain('group "Projects"');
    for (let index = 0; index < COUNT; index++) {
      const title = index === PLAIN ? `Title ${index}` : `link "Title ${index}"`;
      expect(snapshot.split(title)).toHaveLength(2);
    }
    expect(snapshot.split("listitem")).toHaveLength(COUNT + 1);
    expect(items(at).filter((item) => item.hasAttribute("aria-current"))).toHaveLength(1);
    expect(currentOf(at)).toBe(0);
  });

  it("is a list on the server, then the tunnel, without a hydration warning", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(frame(tunnel()));
    const at = parts(container);
    expect(at.root.getAttribute("data-image-tunnel")).toBe("list");
    expectList(at);
    let root: ReturnType<typeof hydrateRoot> | undefined;
    fire(() => {
      root = hydrateRoot(container, frame(tunnel()));
    });
    expect(at.root.getAttribute("data-image-tunnel")).toBe("tunnel");
    expect(errors).not.toHaveBeenCalled();
    fire(() => root?.unmount());
  });

  it("is as tall as its scroll, and stays on the screen while it scrolls", async () => {
    const at = await scene();
    expect(at.root.getBoundingClientRect().height).toBe(HEIGHT + STEP * (COUNT - 1));
    for (const index of [0, 5, COUNT - 1]) {
      await reach(at, index);
      expect(at.stage.getBoundingClientRect().top).toBeCloseTo(0, 0);
    }
  });

  it("marks the image the scroll has reached, and shows only its title", async () => {
    const at = await scene();
    for (const index of [5, COUNT - 1, 0]) {
      await reach(at, index);
      expect(opacities(at)).toEqual(onlyShows(index));
    }
  });

  it("hangs the images on the four walls in turn", async () => {
    const at = await scene();
    const { width, height } = at.canvas.getBoundingClientRect();
    expect(boxOf(at, 0).x).toBeLessThan(width / 2);
    expect(boxOf(at, 1).y).toBeLessThan(height / 2);
    expect(boxOf(at, 2).x).toBeGreaterThan(width / 2);
    expect(boxOf(at, 3).y).toBeGreaterThan(height / 2);
    for (const index of [0, 1, 2, 3]) expectColor(at, index);
  });

  it("leaves the middle of a short tunnel empty", async () => {
    const at = await scene(tunnel(4));
    const { width, height } = at.canvas.getBoundingClientRect();
    expect(pixel(at, width / 2, height / 2)).toEqual([0, 0, 0, 0]);
  });

  it("follows the link of a pressed image, and none from the empty middle", async () => {
    const at = await scene();
    const followed: string[] = [];
    at.list.addEventListener("click", (event) => {
      followed.push((event.target as Element).closest("a")?.hash ?? "");
      event.preventDefault();
    });
    // Far enough for another image to take its place if the page scrolled under the press.
    const image = boxOf(at, 4);
    await press(at, image.x, image.y);
    expect(followed).toEqual(["#image-4"]);
    const { width, height } = at.canvas.getBoundingClientRect();
    await press(at, width / 2, height / 2);
    expect(followed).toEqual(["#image-4"]);
  });

  it("brings the image whose link takes the focus", async () => {
    const at = await scene();
    fire(() => linkOf(at, 7).focus());
    await waitFor(() => expect(currentOf(at)).toBe(7));
    expect(document.activeElement).toBe(linkOf(at, 7));
    expect(opacities(at)).toEqual(onlyShows(7));
  });

  it("goes from image to image with a gamepad, and leaves the moves at both ends", async () => {
    let input: InputSystem | null = null;
    function Capture(): ReactNode {
      const system = useInputSystem();
      useEffect(() => {
        input = system;
      }, [system]);
      return null;
    }
    const at = await scene(
      <NavProvider plugins={[]}>
        <Capture />
        {tunnel()}
      </NavProvider>,
    );
    const move = (intent: "moveUp" | "moveDown" | "moveLeft" | "moveRight"): boolean => {
      let consumed = false;
      fire(() => {
        consumed =
          (input as InputSystem | null)?.emit({ intent, source: "gamepad" }).consumed ?? false;
      });
      return consumed;
    };
    fire(() => linkOf(at, 0).focus());
    expect(move("moveUp")).toBe(false);
    expect(move("moveLeft")).toBe(false);
    for (const [intent, index] of [
      ["moveDown", 1],
      ["moveRight", 2],
      ["moveDown", PLAIN],
      ["moveUp", 2],
      ["moveLeft", 1],
    ] as const) {
      expect(move(intent)).toBe(true);
      await waitFor(() => expect(currentOf(at)).toBe(index));
      expect(document.activeElement).toBe(index === PLAIN ? at.stage : linkOf(at, index));
    }
    await reach(at, COUNT - 1);
    expect(move("moveDown")).toBe(false);
    expect(move("moveRight")).toBe(false);
  });

  it("goes through a nested scroller as through the page", async () => {
    const handle = mount(
      <div data-box="" style={{ height: HEIGHT, width: 320, overflow: "auto" }}>
        {frame(tunnel())}
      </div>,
    );
    const at = parts(handle.container);
    const box = handle.container.querySelector("[data-box]") as HTMLElement;
    const top = (): number => box.getBoundingClientRect().top;
    box.scrollTop = at.root.getBoundingClientRect().top - top();
    await waitFor(() => expect(middleOf(at, 0)[3]).toBe(255));
    box.scrollTop += STEP * 5;
    await waitFor(() => expect(currentOf(at)).toBe(5));
    expect(at.stage.getBoundingClientRect().top).toBeCloseTo(top(), 0);
    fire(() => linkOf(at, 7).focus({ preventScroll: true }));
    await waitFor(() => expect(currentOf(at)).toBe(7));
  });

  it("draws nothing at rest, nor while it is off the screen", async () => {
    const at = await scene();
    await twoFrames();
    await sleep(100);
    const draws = vi.spyOn(WebGL2RenderingContext.prototype, "clear");
    await sleep(200);
    expect(draws).not.toHaveBeenCalled();
    window.scrollTo(0, 0);
    await sleep(200);
    draws.mockClear();
    window.scrollTo(0, 50);
    at.root.style.setProperty("--sui-image-tunnel-far", "5");
    await sleep(200);
    expect(draws).not.toHaveBeenCalled();
    scrollToImage(at, 0);
    await waitFor(() => expect(draws).toHaveBeenCalled());
  });

  it("draws again when how far it sees changes", async () => {
    const at = await scene();
    expect(middleOf(at, 3)[3]).toBeGreaterThan(0);
    at.root.style.setProperty("--sui-image-tunnel-far", "2");
    await waitFor(() => expect(middleOf(at, 3)[3]).toBe(0));
  });

  it("takes the images the app adds and removes", async () => {
    const handle = mount(frame(tunnel(5)));
    const at = await drawn(parts(handle.container));
    handle.render(frame(tunnel()));
    expect(at.root.getBoundingClientRect().height).toBe(HEIGHT + STEP * (COUNT - 1));
    await reach(at, 9);
    await waitFor(() => expectColor(at, 9));
    handle.render(frame(tunnel(2)));
    expect(at.root.getBoundingClientRect().height).toBe(HEIGHT + STEP);
    await reach(at, 0);
    await waitFor(() => expectColor(at, 0));
    const { x, y } = boxOf(at, 0);
    handle.render(frame(<ImageTunnel label="Projects">{[]}</ImageTunnel>));
    expect(at.root.getBoundingClientRect().height).toBe(HEIGHT);
    await waitFor(() => expect(pixel(at, x, y)[3]).toBe(0));
    handle.render(frame(tunnel()));
    await waitFor(() => expectColor(at, 0));
  });

  it("is a list under reduced motion and in print", async () => {
    const handle = mount(frame(tunnel(), "reduced"));
    const at = parts(handle.container);
    await twoFrames();
    expectList(at);
    handle.container.querySelector("[data-motion]")?.setAttribute("data-motion", "full");
    await drawn(at);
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
    const at = parts(mount(frame(tunnel())).container);
    scrollToImage(at, 0);
    await waitFor(() => expect(at.root.getAttribute("data-image-tunnel")).toBe("list"));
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
    expect(at.root.getAttribute("data-image-tunnel")).toBe("tunnel");
    await lose();
    await waitFor(() => expect(at.root.getAttribute("data-image-tunnel")).toBe("list"));
    expectList(at);
  });

  it.each(["before", "after"])(
    "goes back to the list when a crossorigin image is refused %s the canvas",
    async (when) => {
      const said = vi.spyOn(console, "warn").mockImplementation(() => {});
      const node = frame(
        <ImageTunnel label="Projects">
          <img src={picture("red")} alt="" />
          <img
            src={when === "before" ? "data:image/png;base64,AAAA" : picture("blue")}
            crossOrigin="anonymous"
            alt=""
          />
        </ImageTunnel>,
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
        expect(at.root.getAttribute("data-image-tunnel")).toBe("tunnel");
        image.src = "data:image/png;base64,AAAA";
      }
      await waitFor(() => expect(at.root.getAttribute("data-image-tunnel")).toBe("list"));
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
    expect(at.root.getAttribute("data-image-tunnel")).toBe("tunnel");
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
    await sleep(0);
    loss.restoreContext();
    await waitFor(() => expect(gl.isContextLost()).toBe(false));
    await waitFor(() => expectColor(at, 0));
  });
});

describe("image tunnel, without WebGL", () => {
  it("stays a list", async () => {
    const node = frame(tunnel(2));
    HTMLCanvasElement.prototype.getContext = (() => null) as typeof getContext;
    const at = parts(mount(node).container);
    await twoFrames();
    expect(at.root.getAttribute("data-image-tunnel")).toBe("list");
    expect(getComputedStyle(at.canvas).display).toBe("none");
    expect(items(at)[0]?.hasAttribute("aria-current")).toBe(false);
  });
});
