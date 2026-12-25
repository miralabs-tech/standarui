import { addDomEvent } from "../dom/event";
import type { Effect } from "../types";

const HALF_FRAME = 1 / 60;

/** For the element that carries `data-scroll-video` and holds the video. */
export const scrollVideo: Effect = (node) => {
  const view = node?.ownerDocument.defaultView;
  const stage = node?.firstElementChild;
  const video = node?.querySelector("video");
  if (!node || !view || !stage || !video) return undefined;
  let asked = video.currentTime;
  let last = Number.NaN;
  let frame = 0;

  const follow = (): void => {
    const track = node.getBoundingClientRect();
    const box = stage.getBoundingClientRect();
    const jump = Math.abs(track.top - last);
    last = track.top;
    if (jump > box.height) {
      // WebKit keeps the old picture when the video left the screen in the frame of the seek.
      view.cancelAnimationFrame(frame);
      frame = view.requestAnimationFrame(() => {
        frame = view.requestAnimationFrame(() => {
          frame = 0;
          follow();
        });
      });
    }
    if (frame) return;
    const room = track.height - box.height;
    const near = track.top < 2 * view.innerHeight && track.bottom > -view.innerHeight;
    if (room > 0 && near) video.preload = "auto";
    if (video.seeking || !Number.isFinite(video.duration)) return;
    const share = room > 0 ? Math.min(Math.max((box.top - track.top) / room, 0), 1) : 0;
    // WebKit keeps the old picture when the exact end is asked.
    const time = Math.min(share * video.duration, video.duration - HALF_FRAME);
    // Against what was asked, not where the video is: a server without ranges keeps it at 0 for ever.
    if (Math.abs(time - asked) < HALF_FRAME) return;
    asked = time;
    video.currentTime = time;
  };

  const resize = new view.ResizeObserver(follow);
  resize.observe(node);
  const disposers = [
    addDomEvent(node.ownerDocument, "scroll", follow, { capture: true, passive: true }),
    addDomEvent(video, "loadedmetadata", () => {
      asked = video.currentTime;
      follow();
    }),
    // WebKit loses a seek made before the first frame is there.
    addDomEvent(video, "loadeddata", () => {
      asked = Number.NaN;
      follow();
    }),
    addDomEvent(video, "seeked", follow),
  ];
  return () => {
    resize.disconnect();
    view.cancelAnimationFrame(frame);
    for (const dispose of disposers) dispose();
  };
};
