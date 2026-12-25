import { expect, it } from "vitest";
import { scrollVideo } from "../../src/site/scroll-video";
import "../../src/site/scroll-video.css";

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const event = (node: EventTarget, name: string, ms = 4000): Promise<void> =>
  new Promise((resolve) => {
    node.addEventListener(name, () => resolve(), { once: true });
    setTimeout(resolve, ms);
  });

it("probe", { timeout: 120_000 }, async () => {
  const lines: string[] = [];
  const reader = (often: boolean) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", {
      willReadFrequently: often,
    }) as CanvasRenderingContext2D;
    return (video: HTMLVideoElement): number => {
      context.drawImage(video, 0, 0, 1, 1);
      return context.getImageData(0, 0, 1, 1).data[0] as number;
    };
  };
  const load = async (): Promise<HTMLVideoElement> => {
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    video.src = new URL("./scroll-video.mp4", import.meta.url).href;
    document.body.replaceChildren(video);
    await event(video, "canplaythrough");
    return video;
  };
  const both = (video: HTMLVideoElement): string => {
    const [slow, fast] = [reader(false), reader(true)];
    return `fresh gpu ${slow(video)} fresh cpu ${fast(video)} time ${video.currentTime.toFixed(4)}`;
  };

  const scene = (): { video: HTMLVideoElement; section: HTMLElement; stage: HTMLElement } => {
    const section = document.createElement("section");
    const stage = document.createElement("div");
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "none";
    stage.append(video);
    section.append(stage);
    const after = document.createElement("div");
    after.style.height = "900vh";
    document.body.replaceChildren(section, after);
    return { video, section, stage };
  };
  const start = (video: HTMLVideoElement): void => {
    video.addEventListener("loadedmetadata", () => {
      video.currentTime = 1;
    });
    video.src = new URL("./scroll-video.mp4", import.meta.url).href;
    video.preload = "auto";
  };
  const cases: Record<string, { sheet?: boolean; scroll?: boolean; preload?: boolean; css?: string }> = {
    plain: {},
    preload: { preload: true },
    sheet: { sheet: true },
    "sheet scroll": { sheet: true, scroll: true },
    "sheet scroll preload": { sheet: true, scroll: true, preload: true },
    cover: { css: "width:300px;height:300px;object-fit:cover" },
    large: { css: "display:block;width:100%;height:100vh" },
    "large cover": { css: "display:block;width:100%;height:100vh;object-fit:cover" },
  };
  for (const [name, use] of Object.entries(cases)) {
    const { video, section, stage } = scene();
    if (use.sheet) section.dataset.scrollVideo = "";
    if (use.css) video.style.cssText = use.css;
    start(video);
    await wait(1200);
    const middle = both(video);
    if (use.scroll) window.scrollTo(0, section.offsetHeight - stage.offsetHeight);
    if (use.preload) video.preload = "auto";
    video.currentTime = 2 - 1 / 60;
    await wait(1000);
    lines.push(`way ${name}: middle ${middle} | end ${both(video)} | ${video.clientWidth}x${video.clientHeight}`);
    window.scrollTo(0, 0);
  }
  {
    const { video, section, stage } = scene();
    section.dataset.scrollVideo = "";
    video.src = new URL("./scroll-video.mp4", import.meta.url).href;
    const stop = scrollVideo(section);
    const span = section.offsetHeight - stage.offsetHeight;
    window.scrollTo(0, span / 2);
    await wait(1200);
    const middle = both(video);
    window.scrollTo(0, span);
    await wait(1000);
    lines.push(`way effect, preload set once: middle ${middle} | end ${both(video)}`);
    window.scrollTo(0, span * 0.8);
    await wait(600);
    const later = both(video);
    window.scrollTo(0, span);
    await wait(600);
    lines.push(`way   then 0.8: ${later} | end ${both(video)}`);
    stop?.();
    window.scrollTo(0, 0);
  }
  expect(`\n${lines.join("\n")}\n`).toBe("");
});
