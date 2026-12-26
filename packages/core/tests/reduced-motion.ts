import { vi } from "vitest";
import { commands } from "vitest/browser";

declare module "vitest/browser" {
  interface BrowserCommands {
    emulateReducedMotion: (reducedMotion: "reduce" | null) => Promise<void>;
  }
}

export async function emulateReducedMotion(reducedMotion: "reduce" | null): Promise<void> {
  await commands.emulateReducedMotion(reducedMotion);
  const wanted = reducedMotion === "reduce";
  await vi.waitFor(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches === wanted) return;
      throw new Error(
        `emulateReducedMotion(${reducedMotion}) never reached the test frame: the setting is at fault, not the effect`,
      );
    },
    { timeout: 5000, interval: 10 },
  );
}
