import { expect, it } from "vitest";
import "../../src/site/scroll-video.css";

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

type Ask = (time: number, far: boolean) => void;
const strategies: Record<string, (video: HTMLVideoElement) => Ask> = {
  "at once": (video) => (time) => {
    video.currentTime = time;
  },
  "two frames later": (video) => (time) => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        video.currentTime = time;
      }),
    );
  },
  "150 ms later": (video) => (time) => {
    setTimeout(() => {
      video.currentTime = time;
    }, 150);
  },
  ...Object.fromEntries(
    [60, 120, 250].map((delay) => [
      `at once and the same again after ${delay} ms`,
      (video: HTMLVideoElement): Ask =>
        (time, far) => {
          video.currentTime = time;
          if (!far) return;
          setTimeout(() => {
            video.currentTime = time;
          }, delay);
        },
    ]),
  ),
};

it("probe", { timeout: 170_000 }, async () => {
  const lines: string[] = [];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  const luma = (video: HTMLVideoElement): number => {
    context.drawImage(video, 0, 0, 1, 1);
    return context.getImageData(0, 0, 1, 1).data[0] as number;
  };
  for (const [name, strategy] of Object.entries(strategies)) {
    const ends: string[] = [];
    for (let round = 0; round < 8; round += 1) {
      const section = document.createElement("section");
      section.dataset.scrollVideo = "";
      const stage = document.createElement("div");
      const video = document.createElement("video");
      video.muted = true;
      video.preload = "auto";
      stage.append(video);
      section.append(stage);
      const [before, after] = [document.createElement("div"), document.createElement("div")];
      before.style.height = "100vh";
      after.style.height = "300vh";
      document.body.replaceChildren(before, section, after);
      const ask = strategy(video);
      video.addEventListener("loadedmetadata", () => {
        video.currentTime = 1;
      });
      video.src = new URL("./scroll-video.mp4", import.meta.url).href;
      const span = section.offsetHeight - stage.offsetHeight;
      window.scrollTo(0, section.offsetTop + span / 2);
      const until = performance.now() + 3000;
      while (performance.now() < until && (video.seeking || luma(video) < 100)) await wait(50);
      document.addEventListener("scroll", () => ask(2 - 1 / 60, true), { once: true });
      window.scrollTo(0, section.offsetTop + span);
      let last = 0;
      const start = performance.now();
      while (performance.now() - start < 1300) {
        last = luma(video);
        if (last > 220) break;
        await wait(50);
      }
      ends.push(last > 220 ? `ok@${Math.round(performance.now() - start)}` : `OLD(${last})`);
      window.scrollTo(0, 0);
    }
    lines.push(`way ${name}: ${ends.join(" ")}`);
  }
  expect(`\n${lines.join("\n")}\n`).toBe("");
});
