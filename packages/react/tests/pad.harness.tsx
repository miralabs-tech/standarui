import { useEffect } from "react";
import { expect } from "vitest";
import { ButtonRoot } from "../src/components/button/button";
import type { InputSystem } from "../src/nav";
import { NavProvider, spatialPlugin, useInputSystem } from "../src/nav";
import { fire, type Mounted, mount, settle, twoFrames } from "./render-harness";

export type OriginPlace = "above-start" | "above-end" | "below-start" | "before";

export type PadIntent = "moveUp" | "moveDown" | "moveLeft" | "moveRight";

export interface FromOrigin {
  readonly view: Mounted;
  readonly origin: HTMLElement;
}

const spatial = [spatialPlugin({ mode: "app" })];

let input: InputSystem | null = null;

function Capture(): React.ReactNode {
  const system = useInputSystem();
  useEffect(() => {
    input = system;
  }, [system]);
  return null;
}

export function padScene(
  children: React.ReactNode,
  place: OriginPlace = "above-start",
): React.ReactNode {
  const origin = (
    <ButtonRoot key="origin" data-testid="origin" style={{ display: "inline-block", width: 80 }}>
      Before
    </ButtonRoot>
  );
  const content = <div key="content">{children}</div>;
  return (
    <NavProvider plugins={spatial}>
      <Capture />
      <div
        style={{
          display: "flex",
          flexDirection: place === "before" ? "row" : "column",
          alignItems: place === "above-end" ? "flex-end" : "flex-start",
          gap: 16,
          width: "max-content",
          whiteSpace: "nowrap",
        }}
      >
        {place === "below-start" ? [content, origin] : [origin, content]}
      </div>
    </NavProvider>
  );
}

export function pad(intent: PadIntent): Promise<void> {
  fire(() => {
    input?.emit({ intent, source: "gamepad" });
  });
  return twoFrames();
}

export async function mountFromOrigin(
  children: React.ReactNode,
  place?: OriginPlace,
): Promise<FromOrigin> {
  const view = mount(padScene(children, place));
  await settle();
  const origin = view.container.querySelector<HTMLElement>('[data-testid="origin"]');
  if (origin === null) throw new Error("no origin");
  if (!document.hasFocus()) window.focus();
  fire(() => origin.focus());
  await settle();
  expect(document.activeElement).toBe(origin);
  return { view, origin };
}

export function focusedText(): string | null | undefined {
  return document.activeElement?.textContent;
}
