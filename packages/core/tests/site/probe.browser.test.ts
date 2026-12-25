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
  const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));
  const delays: Record<string, () => Promise<void>> = {
    now: async () => {},
    "in the frame": frame,
    "a frame later": async () => {
      await frame();
      await frame();
    },
    "two frames later": async () => {
      await frame();
      await frame();
      await frame();
    },
    "100 ms later": () => wait(100),
  };
  for (const length of [3, 1]) {
    for (const [name, delay] of Object.entries(delays)) {
      const { video, section, stage } = scene();
      section.dataset.scrollVideo = "";
      section.style.setProperty("--sui-scroll-video-length", String(length));
      start(video);
      const span = section.offsetHeight - stage.offsetHeight;
      window.scrollTo(0, span / 2);
      await wait(1000);
      const scrolled = new Promise((resolve) => {
        document.addEventListener("scroll", resolve, { once: true });
      });
      window.scrollTo(0, span);
      await scrolled;
      await delay();
      video.currentTime = 2 - 1 / 60;
      await wait(800);
      const first = both(video);
      video.currentTime = 2 - 1 / 50;
      await wait(500);
      lines.push(`way length ${length} ${name}: end ${first} | asked again ${both(video)}`);
      window.scrollTo(0, 0);
    }
  }
  for (const length of [3, 1]) {
    const { video, section, stage } = scene();
    section.dataset.scrollVideo = "";
    section.style.setProperty("--sui-scroll-video-length", String(length));
    video.src = new URL("./scroll-video.mp4", import.meta.url).href;
    const stop = scrollVideo(section);
    const span = section.offsetHeight - stage.offsetHeight;
    window.scrollTo(0, span / 2);
    await wait(1200);
    window.scrollTo(0, span);
    await wait(1000);
    lines.push(`way effect of today, length ${length}: end ${both(video)}`);
    stop?.();
    window.scrollTo(0, 0);
  }
  expect(`\n${lines.join("\n")}\n`).toBe("");
});
