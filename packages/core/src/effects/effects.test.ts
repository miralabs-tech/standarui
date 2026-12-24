import { describe, expect, it, vi } from "vitest";
import { clipReveal } from "./clip-reveal";
import { createMagnetic, magnetic } from "./magnetic";
import { morphView } from "./morph-view";
import { playShake, shake } from "./shake";
import { spotlight } from "./spotlight";
import { createStagger, stagger } from "./stagger";
import { createTilt, tilt } from "./tilt";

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
