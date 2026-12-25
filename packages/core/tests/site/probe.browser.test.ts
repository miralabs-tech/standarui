import { expect, it } from "vitest";

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

it("probe", { timeout: 120_000 }, async () => {
  const lines: string[] = [];
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  const load = async (): Promise<HTMLVideoElement> => {
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    video.src = new URL("./scroll-video.mp4", import.meta.url).href;
    document.body.replaceChildren(video);
    await new Promise((resolve) => {
      video.addEventListener("canplaythrough", resolve, { once: true });
      setTimeout(resolve, 4000);
    });
    return video;
  };
  const luma = (video: HTMLVideoElement): number => {
    context.drawImage(video, 0, 0, 1, 1);
    return context.getImageData(0, 0, 1, 1).data[0] as number;
  };
  const seek = async (video: HTMLVideoElement, time: number, ms = 700): Promise<void> => {
    video.currentTime = time;
    await wait(ms);
  };
  const report = (name: string, video: HTMLVideoElement): void => {
    lines.push(
      `${name}: luma ${luma(video)} time ${video.currentTime.toFixed(4)} ended ${video.ended} ready ${video.readyState} seeking ${video.seeking}`,
    );
  };
  const first = await load();
  lines.push(`duration ${first.duration}`);
  for (const time of [1, 1.5, 1.8, 1.9]) {
    await seek(first, time);
    report(`walk ${time}`, first);
  }
  for (const offset of [0, 1 / 120, 1 / 60, 1 / 40, 1 / 30, 1 / 25, 1 / 20, 1 / 15, 1 / 10]) {
    const video = await load();
    await seek(video, 1);
    await seek(video, 2 - offset);
    report(`mid -> end-${offset.toFixed(4)}`, video);
  }
  for (const offset of [0, 1 / 60]) {
    const video = await load();
    await seek(video, 1);
    await seek(video, 1.9);
    await seek(video, 2 - offset);
    report(`mid -> 1.9 -> end-${offset.toFixed(4)}`, video);
    await seek(video, 1);
    report("  then back to 1", video);
  }
  const twice = await load();
  await seek(twice, 1);
  await seek(twice, 2 - 1 / 60);
  await seek(twice, 2 - 1 / 30);
  report("mid -> end-1/60 -> end-1/30", twice);
  expect(`\n${lines.join("\n")}\n`).toBe("");
});
