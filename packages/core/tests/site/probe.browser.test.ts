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

  for (const settle of [0, 700]) {
    const video = await load();
    video.currentTime = 1;
    await event(video, "seeked");
    await wait(settle);
    video.currentTime = 2 - 1 / 60;
    await event(video, "seeked");
    const at = both(video);
    await wait(1000);
    lines.push(`raw settle ${settle}: at seeked ${at} | after 1s ${both(video)}`);
  }

  for (const often of [false, true]) {
    const video = await load();
    const read = reader(often);
    video.currentTime = 1;
    await event(video, "seeked");
    await wait(300);
    const middle = read(video);
    video.currentTime = 2 - 1 / 60;
    await event(video, "seeked");
    await wait(1000);
    lines.push(`same canvas often=${often}: middle ${middle} end ${read(video)} | ${both(video)}`);
  }

  for (const settle of [0, 700]) {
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
    const start = performance.now();
    for (const name of ["loadedmetadata", "loadeddata", "seeking", "seeked", "emptied"]) {
      video.addEventListener(name, () =>
        events.push(`${name}@${Math.round(performance.now() - start)}:${video.currentTime.toFixed(3)}`),
      );
    }
    video.src = new URL("./scroll-video.mp4", import.meta.url).href;
    document.body.replaceChildren(section, after);
    const stop = scrollVideo(section);
    const span = (): number => section.offsetHeight - stage.offsetHeight;
    window.scrollTo(0, span() / 2);
    await wait(1500 + settle);
    const middle = both(video);
    window.scrollTo(0, span());
    await wait(1500);
    lines.push(`effect ${settle}: middle ${middle} | end ${both(video)} | ${events.join(" ")}`);
    stop?.();
    window.scrollTo(0, 0);
  }
  expect(`\n${lines.join("\n")}\n`).toBe("");
});
