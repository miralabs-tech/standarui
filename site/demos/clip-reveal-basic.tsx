import { clipReveal } from "@standarui/core/effects/clip-reveal";
import { Button } from "@standarui/react/button";
import { type ReactNode, useState } from "react";

export function ClipRevealBasic(): ReactNode {
  const [open, setOpen] = useState(false);

  return (
    <div data-demo="clip-reveal">
      <Button onClick={() => setOpen(!open)}>{open ? "Close" : "Open"}</Button>
      {open ? <div ref={clipReveal}>Opened from the point you pressed.</div> : null}
    </div>
  );
}
