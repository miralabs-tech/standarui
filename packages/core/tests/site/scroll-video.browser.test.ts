import { afterEach, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { scrollVideo } from "../../src/site/scroll-video";
import "../../src/site/scroll-video.css";

declare module "vitest/browser" {
  interface BrowserCommands {
    emulateReducedMotion: (reducedMotion: "reduce" | null) => Promise<void>;
    emulatePrint: (media: "print" | null) => Promise<void>;
  }
}

const cleanups: VoidFunction[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
  window.scrollTo(0, 0);
  await commands.emulateReducedMotion(null);
  await commands.emulatePrint(null);
});

const frames = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

// Longer than the delay after which a long scroll is asked again.
const later = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 400));

interface Media {
  duration: number;
  time: number;
  seeking: boolean;
  stuck: boolean;
  asked: number[];
}

function standIn(video: HTMLVideoElement, start: Partial<Media>): Media {
  const media: Media = {
    duration: 2,
    time: 0,
    seeking: false,
    stuck: false,
    asked: [],
    ...start,
  };
  Object.defineProperty(video, "duration", { get: () => media.duration });
  Object.defineProperty(video, "seeking", { get: () => media.seeking });
  Object.defineProperty(video, "currentTime", {
    get: () => media.time,
    set: (value: number) => {
      media.asked.push(value);
      if (!media.stuck) media.time = value;
    },
  });
  return media;
}

function markup(): { section: HTMLElement; stage: HTMLElement; video: HTMLVideoElement } {
  const section = document.createElement("section");
  section.setAttribute("data-scroll-video", "");
  const stage = document.createElement("div");
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "none";
  stage.append(video);
  section.append(stage);
  return { section, stage, video };
}

function spacer(screens: number): HTMLElement {
  const node = document.createElement("div");
  node.style.height = `${window.innerHeight * screens}px`;
  return node;
}

async function scene({ before = 1, install = true, ...start }: SceneOptions = {}) {
  const wrapper = document.createElement("div");
  const parts = markup();
  wrapper.append(spacer(before), parts.section, spacer(3));
  document.body.append(wrapper);
  const media = standIn(parts.video, start);
  const dispose = install ? (scrollVideo(parts.section) as VoidFunction) : () => {};
  cleanups.push(dispose);
  await frames();
  return { wrapper, ...parts, media, dispose };
}

type SceneOptions = Partial<Media> & { before?: number; install?: boolean };

const room = (section: HTMLElement, stage: HTMLElement): number =>
  section.getBoundingClientRect().height - stage.getBoundingClientRect().height;

async function scrollToShare(
  section: HTMLElement,
  stage: HTMLElement,
  share: number,
  extra = 0,
): Promise<void> {
  const top = window.scrollY + section.getBoundingClientRect().top;
  window.scrollTo(0, top + share * room(section, stage) + extra);
  await frames();
}

// The scroll event is sent by hand so the effect runs within this task.
function scrollNow(section: HTMLElement, stage: HTMLElement, share: number): void {
  const top = window.scrollY + section.getBoundingClientRect().top;
  window.scrollTo(0, top + share * room(section, stage));
  document.dispatchEvent(new Event("scroll"));
}

const height = (node: HTMLElement): number => node.getBoundingClientRect().height;

describe("scroll-video", () => {
  it("makes the section four heights of the video, tuned by both variables", async () => {
    const { section, stage } = await scene({ install: false });
    expect(height(stage)).toBeCloseTo(window.innerHeight, 0);
    expect(height(section)).toBeCloseTo(4 * window.innerHeight, 0);
    section.style.setProperty("--sui-scroll-video-height", "200px");
    section.style.setProperty("--sui-scroll-video-length", "2");
    expect(height(stage)).toBeCloseTo(200, 0);
    expect(height(section)).toBeCloseTo(600, 0);
  });

  it("takes one height under data-motion, and a nested full gives the four back", async () => {
    const { wrapper, section } = await scene({ install: false });
    section.style.setProperty("--sui-scroll-video-height", "200px");
    wrapper.setAttribute("data-motion", "reduced");
    expect(height(section)).toBeCloseTo(200, 0);
    section.setAttribute("data-motion", "full");
    expect(height(section)).toBeCloseTo(800, 0);
  });

  it("takes one height under the system preference", async () => {
    await commands.emulateReducedMotion("reduce");
    const { section } = await scene({ install: false });
    section.style.setProperty("--sui-scroll-video-height", "200px");
    await expect.poll(() => height(section)).toBeCloseTo(200, 0);
  });

  it("takes one height in print", async () => {
    const { section } = await scene({ install: false });
    section.style.setProperty("--sui-scroll-video-height", "200px");
    await commands.emulatePrint("print");
    await expect.poll(() => height(section)).toBeCloseTo(200, 0);
  });

  it("keeps its first child at the top while the section scrolls", async () => {
    const { section, stage } = await scene();
    for (const share of [0.25, 0.5, 1]) {
      await scrollToShare(section, stage, share);
      expect(stage.getBoundingClientRect().top).toBeCloseTo(0, 0);
    }
  });

  it("sets the time from the scroll, from the start to the end and back", async () => {
    const { section, stage, media } = await scene();
    expect(media.time).toBe(0);
    await scrollToShare(section, stage, 0.5);
    expect(media.time).toBeCloseTo(1, 1);
    await scrollToShare(section, stage, 1);
    expect(media.time).toBeCloseTo(2 - 1 / 60, 3);
    await scrollToShare(section, stage, 1, window.innerHeight / 2);
    expect(media.time).toBeCloseTo(2 - 1 / 60, 3);
    window.scrollTo(0, 0);
    await frames();
    expect(media.time).toBe(0);
  });

  it("follows a scroll container that is not the page", async () => {
    const scroller = document.createElement("div");
    scroller.style.cssText = "position: fixed; inset: 0 0 auto 0; height: 300px; overflow: auto";
    const { section, stage, video } = markup();
    section.style.setProperty("--sui-scroll-video-height", "300px");
    const before = document.createElement("div");
    before.style.height = "100px";
    const after = document.createElement("div");
    after.style.height = "600px";
    scroller.append(before, section, after);
    document.body.append(scroller);
    const media = standIn(video, {});
    cleanups.push(scrollVideo(section) as VoidFunction);
    await frames();

    scroller.scrollTop = 100 + 450;
    await frames();
    expect(media.time).toBeCloseTo(1, 1);
    expect(stage.getBoundingClientRect().top).toBeCloseTo(0, 0);
    scroller.scrollTop = 100 + 900;
    await frames();
    expect(media.time).toBeCloseTo(2 - 1 / 60, 3);
    scroller.scrollTop = 0;
    await frames();
    expect(media.time).toBe(0);
  });

  it("asks nothing while a seek is under way, then the latest position", async () => {
    const { section, stage, video, media } = await scene();
    media.seeking = true;
    await scrollToShare(section, stage, 0.25);
    await scrollToShare(section, stage, 0.75);
    expect(media.asked).toEqual([]);
    media.seeking = false;
    video.dispatchEvent(new Event("seeked"));
    expect(media.asked).toHaveLength(1);
    expect(media.asked[0]).toBeCloseTo(1.5, 1);
  });

  it("asks at once after a long scroll, then once more where the scroll is by then", async () => {
    const { section, stage, media } = await scene({ before: 0 });
    scrollNow(section, stage, 0.5);
    expect(media.asked).toHaveLength(1);
    expect(media.asked[0]).toBeCloseTo(1, 1);
    scrollNow(section, stage, 0.6);
    expect(media.asked).toHaveLength(2);
    await later();
    expect(media.asked).toHaveLength(3);
    expect(media.asked[2]).toBeCloseTo(1.2, 1);
  });

  it("asks only once after a scroll shorter than the video", async () => {
    const { section, stage, media } = await scene({ before: 0 });
    scrollNow(section, stage, 0.25);
    expect(media.asked).toHaveLength(1);
    await later();
    expect(media.asked).toHaveLength(1);
  });

  it("asks again only once after two long scrolls in a row", async () => {
    const { section, stage, media } = await scene({ before: 0 });
    scrollNow(section, stage, 0.5);
    scrollNow(section, stage, 1);
    expect(media.asked).toHaveLength(2);
    await later();
    expect(media.asked).toHaveLength(3);
    expect(media.asked[2]).toBeCloseTo(2 - 1 / 60, 3);
  });

  it("asks again at seeked when a seek is under way after a long scroll", async () => {
    const { section, stage, video, media } = await scene({ before: 0 });
    scrollNow(section, stage, 0.5);
    media.seeking = true;
    await later();
    expect(media.asked).toHaveLength(1);
    media.seeking = false;
    video.dispatchEvent(new Event("seeked"));
    expect(media.asked).toHaveLength(2);
    expect(media.asked[1]).toBeCloseTo(1, 1);
    await later();
    expect(media.asked).toHaveLength(2);
  });

  it("repeats a long scroll only once on a video that stays at 0", async () => {
    const { section, stage, video, media } = await scene({ before: 0, stuck: true });
    scrollNow(section, stage, 0.5);
    await later();
    expect(media.asked).toHaveLength(2);
    video.dispatchEvent(new Event("seeked"));
    document.dispatchEvent(new Event("scroll"));
    await later();
    expect(media.asked).toHaveLength(2);
  });

  it("never asks the same position twice from a video that stays at 0", async () => {
    const { section, stage, video, media } = await scene({ before: 0, stuck: true });
    await scrollToShare(section, stage, 0.25);
    video.dispatchEvent(new Event("seeked"));
    video.dispatchEvent(new Event("seeked"));
    document.dispatchEvent(new Event("scroll"));
    await later();
    expect(media.time).toBe(0);
    expect(media.asked).toHaveLength(1);
  });

  it("does not ask a move shorter than 1/60 s", async () => {
    const { section, stage, media } = await scene({ before: 0 });
    await scrollToShare(section, stage, 0.25);
    expect(media.asked).toHaveLength(1);
    const frame = room(section, stage) / media.duration / 60;
    await scrollToShare(section, stage, 0.25, Math.floor(frame / 2));
    expect(media.asked).toHaveLength(1);
    await scrollToShare(section, stage, 0.25, Math.ceil(frame * 2));
    expect(media.asked).toHaveLength(2);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY])(
    "asks nothing while the duration is %s",
    async (duration) => {
      const { section, stage, video, media } = await scene({ duration });
      await scrollToShare(section, stage, 0.5);
      video.dispatchEvent(new Event("seeked"));
      expect(media.asked).toEqual([]);
      media.duration = 2;
      video.dispatchEvent(new Event("loadedmetadata"));
      expect(media.asked).toHaveLength(1);
      expect(media.asked[0]).toBeCloseTo(1, 1);
    },
  );

  it("places a new source at the scroll position", async () => {
    const { section, stage, video, media } = await scene({ before: 0 });
    await scrollToShare(section, stage, 0.25);
    media.time = 0;
    video.dispatchEvent(new Event("loadedmetadata"));
    expect(media.asked).toHaveLength(2);
    expect(media.time).toBeCloseTo(0.5, 1);
  });

  it("asks its position again once the first frame is there", async () => {
    const { section, stage, video, media } = await scene({ before: 0 });
    await scrollToShare(section, stage, 0.25);
    media.seeking = true;
    video.dispatchEvent(new Event("loadeddata"));
    media.time = 0;
    media.seeking = false;
    video.dispatchEvent(new Event("seeked"));
    expect(media.asked).toHaveLength(2);
    expect(media.time).toBeCloseTo(0.5, 1);
  });

  it("asks for the file only within one screen of the section", async () => {
    const { video } = await scene({ before: 3 });
    expect(video.preload).toBe("none");
    window.scrollTo(0, window.innerHeight * 0.5);
    await frames();
    expect(video.preload).toBe("none");
    window.scrollTo(0, window.innerHeight * 1.5);
    await frames();
    expect(video.preload).toBe("auto");
  });

  it("never asks for the file under reduced motion", async () => {
    await commands.emulateReducedMotion("reduce");
    const { video, media } = await scene();
    window.scrollTo(0, window.innerHeight);
    await frames();
    expect(video.preload).toBe("none");
    expect(media.asked).toEqual([]);
  });

  it("goes back to 0 when motion is reduced at runtime", async () => {
    const { wrapper, section, stage, media } = await scene();
    await scrollToShare(section, stage, 0.5);
    expect(media.time).toBeCloseTo(1, 1);
    wrapper.setAttribute("data-motion", "reduced");
    await frames();
    expect(media.time).toBe(0);
  });

  it("stops everything once cleaned up", async () => {
    const { section, stage, video, media, dispose } = await scene({ before: 3 });
    dispose();
    await scrollToShare(section, stage, 0.5);
    video.dispatchEvent(new Event("seeked"));
    video.dispatchEvent(new Event("loadedmetadata"));
    section.style.setProperty("--sui-scroll-video-length", "1");
    await frames();
    expect(media.asked).toEqual([]);
    expect(video.preload).toBe("none");
  });

  it("does not repeat a long scroll once cleaned up", async () => {
    const { section, stage, media, dispose } = await scene({ before: 0 });
    scrollNow(section, stage, 0.5);
    dispose();
    await later();
    expect(media.asked).toHaveLength(1);
  });

  it("returns nothing without a node, a video or a child", () => {
    const empty = document.createElement("section");
    const bare = document.createElement("section");
    bare.append(document.createElement("div"));
    expect(scrollVideo(null)).toBeUndefined();
    expect(scrollVideo(bare)).toBeUndefined();
    expect(scrollVideo(empty)).toBeUndefined();
  });

  const plays = document.createElement("video").canPlayType('video/mp4; codecs="avc1.42E01E"');

  it.skipIf(plays === "")("sets the time of a real file from the scroll", async () => {
    const parts = markup();
    parts.video.src = new URL("./scroll-video.mp4", import.meta.url).href;
    document.body.append(spacer(1), parts.section, spacer(3));
    cleanups.push(scrollVideo(parts.section) as VoidFunction);
    await scrollToShare(parts.section, parts.stage, 0.5);
    await expect.poll(() => parts.video.currentTime, { timeout: 10_000 }).toBeCloseTo(1, 1);
  });

  it.skipIf(plays === "")(
    "shows the last frame after a jump from the middle to the end",
    async () => {
      const parts = markup();
      parts.video.src = new URL("./scroll-video.mp4", import.meta.url).href;
      document.body.append(spacer(1), parts.section, spacer(3));
      cleanups.push(scrollVideo(parts.section) as VoidFunction);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;
      const luma = (): number => {
        context.drawImage(parts.video, 0, 0, 1, 1);
        return context.getImageData(0, 0, 1, 1).data[0] as number;
      };

      await scrollToShare(parts.section, parts.stage, 0.5);
      await vi.waitFor(
        () => {
          expect(parts.video.seeking).toBe(false);
          expect(luma()).toBeGreaterThan(100);
          expect(luma()).toBeLessThan(150);
        },
        { timeout: 10_000 },
      );
      await scrollToShare(parts.section, parts.stage, 1);
      await vi.waitFor(() => expect(luma()).toBeGreaterThan(220), { timeout: 5_000 });
    },
  );
});
