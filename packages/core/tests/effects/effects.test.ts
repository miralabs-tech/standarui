import { describe, expect, it, vi } from "vitest";
import { clipReveal } from "../../src/effects/clip-reveal";
import { createMagnetic, magnetic } from "../../src/effects/magnetic";
import { morphView } from "../../src/effects/morph-view";
import { playShake, shake } from "../../src/effects/shake";
import { spotlight } from "../../src/effects/spotlight";
import { createStagger, stagger } from "../../src/effects/stagger";
import { createTilt, tilt } from "../../src/effects/tilt";
import { circleReveal } from "../../src/site/circle-reveal";
import { liquidReveal } from "../../src/site/liquid-reveal";
import { scrollVideo } from "../../src/site/scroll-video";
import { stackedCards } from "../../src/site/stacked-cards";

const effects = {
  magnetic,
  soft: createMagnetic({ strength: 0.2 }),
  tilt,
  tilted: createTilt({ max: 4 }),
  spotlight,
  shake,
  stagger,
  staggered: createStagger({ limit: 3 }),
  clipReveal,
  stackedCards,
  circleReveal,
  scrollVideo,
  liquidReveal,
};

describe("effects without a DOM", () => {
  it.each(Object.entries(effects))("%s tolerates null", (_name, effect) => {
    expect(effect(null)).toBeUndefined();
  });

  it("plays no shake on nothing", () => {
    expect(() => playShake(null)).not.toThrow();
  });

  it("runs the update of a view morph and hands its error to the caller", async () => {
    const update = vi.fn();
    const done = morphView(update);
    expect(update).toHaveBeenCalledOnce();
    await done;
    await expect(
      morphView(() => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
  });
});
