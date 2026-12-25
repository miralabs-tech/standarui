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

  for (const round of [1, 2, 3]) {
    const section = document.createElement("section");
    section.dataset.scrollVideo = "";
    const stage = document.createElement("div");
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "none";
    stage.append(video);
    section.append(stage);
    const after = document.createElement("div");
    after.style.height = "300vh";
    const events: string[] = [];
    for (const name of ["loadedmetadata", "loadeddata", "seeking", "seeked"]) {
      video.addEventListener(name, () => events.push(`${name}:${video.currentTime.toFixed(2)}`));
    }
    video.src = `${new URL("./scroll-video.mp4", import.meta.url).href}?${round}`;
    document.body.replaceChildren(section, after);
    const stop = scrollVideo(section);
    const span = (): number => section.offsetHeight - stage.offsetHeight;
    window.scrollTo(0, span() / 2);
    await wait(1500);
    const middle = both(video);
    window.scrollTo(0, span());
    await wait(1200);
    lines.push(`way effect ${round}: middle ${middle} | end ${both(video)} | ${events.join(" ")}`);
    stop?.();
    window.scrollTo(0, 0);
  }
  expect(`\n${lines.join("\n")}\n`).toBe("");
});
