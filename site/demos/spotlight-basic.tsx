import { spotlight } from "@standarui/core/effects/spotlight";
import { Button } from "@standarui/react/button";
import type { ReactNode } from "react";

export function SpotlightBasic(): ReactNode {
  return (
    <div data-demo="spotlight" ref={spotlight}>
      <Button variant="plain">Overview</Button>
      <Button variant="plain">Activity</Button>
      <Button variant="plain">Settings</Button>
    </div>
  );
}
