import { expect, it } from "vitest";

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

  const strategies: Record<string, (video: HTMLVideoElement) => void> = {
    metadata: (video) => {
      video.addEventListener("loadedmetadata", () => {
        video.currentTime = 1;
      });
    },
    data: (video) => {
      video.addEventListener("loadeddata", () => {
        video.currentTime = 1;
      });
    },
    "metadata+data": (video) => {
      for (const name of ["loadedmetadata", "loadeddata"]) {
        video.addEventListener(name, () => {
          video.currentTime = 1;
        });
      }
    },
    "metadata, once more at seeked if lost": (video) => {
      let again = true;
      video.addEventListener("loadedmetadata", () => {
        video.currentTime = 1;
      });
      video.addEventListener("seeked", () => {
        if (!again || Math.abs(video.currentTime - 1) < 0.1) return;
        again = false;
        video.currentTime = 1;
      });
    },
    canplay: (video) => {
      video.addEventListener("canplay", () => {
        if (video.currentTime === 0) video.currentTime = 1;
      });
    },
  };
  for (const [name, install] of Object.entries(strategies)) {
    for (const round of [1, 2]) {
      const video = document.createElement("video");
      video.muted = true;
      video.preload = "none";
      document.body.replaceChildren(video);
      const events: string[] = [];
      for (const type of ["loadedmetadata", "loadeddata", "canplay", "seeked"]) {
        video.addEventListener(type, () => events.push(`${type}:${video.currentTime.toFixed(2)}`));
      }
      install(video);
      video.src = `${new URL("./scroll-video.mp4", import.meta.url).href}?${round}`;
      video.preload = "auto";
      await wait(1500);
      const middle = both(video);
      video.currentTime = 2 - 1 / 60;
      await wait(1000);
      lines.push(`way ${name} ${round}: middle ${middle} | end ${both(video)} | ${events.join(" ")}`);
    }
  }
  expect(`\n${lines.join("\n")}\n`).toBe("");
});
