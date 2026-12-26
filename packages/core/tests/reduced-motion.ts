import { vi } from "vitest";
import { commands } from "vitest/browser";

declare module "vitest/browser" {
  interface BrowserCommands {
    emulateReducedMotion: (reducedMotion: "reduce" | null) => Promise<void>;
  }
}

const QUERY = "(prefers-reduced-motion: reduce)";

const sheet = document.createElement("style");
sheet.textContent = `@media ${QUERY} { [data-motion-probe] { --motion-probe: 1 } }`;
const probe = document.createElement("div");
probe.dataset.motionProbe = "";
probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none";

const styled = (): boolean => getComputedStyle(probe).getPropertyValue("--motion-probe") === "1";

async function send(reducedMotion: "reduce" | null): Promise<void> {
  await commands.emulateReducedMotion(reducedMotion);
  await vi.waitFor(
    () => {
      if (window.matchMedia(QUERY).matches === (reducedMotion === "reduce")) return;
      throw new Error(
        `emulateReducedMotion(${reducedMotion}) never reached the test frame: the setting is at fault, not the effect`,
      );
    },
    { timeout: 5000, interval: 10 },
  );
}

async function restyled(wanted: boolean): Promise<boolean> {
  const end = performance.now() + 250;
  while (styled() !== wanted) {
    if (performance.now() > end) return false;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  return true;
}

function reread(): void {
  for (const each of [...document.styleSheets]) {
    if (each.disabled) continue;
    each.disabled = true;
    each.disabled = false;
  }
}

export async function emulateReducedMotion(reducedMotion: "reduce" | null): Promise<void> {
  if (!sheet.isConnected) document.head.append(sheet);
  if (!probe.isConnected) document.documentElement.append(probe);
  // Read before the change: only a style computed beforehand can be found stale.
  styled();
  await send(reducedMotion);
  const wanted = reducedMotion === "reduce";
  if (await restyled(wanted)) return;
  // WebKit can answer `matchMedia` with the new setting and keep the old styles.
  reread();
  if (await restyled(wanted)) return;
  await send(wanted ? null : "reduce");
  await send(reducedMotion);
  if (await restyled(wanted)) return;
  throw new Error(
    `emulateReducedMotion(${reducedMotion}) reached matchMedia but the styles are stale: the engine is at fault, not the effect`,
  );
}
