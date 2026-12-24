import { playShake, shake } from "@standarui/core/effects/shake";
import { Button } from "@standarui/react/button";
import { type ReactNode, useRef, useState } from "react";

export function ShakeBasic(): ReactNode {
  const [invalid, setInvalid] = useState(false);
  const form = useRef<HTMLDivElement>(null);

  return (
    <div data-demo="shake">
      <div ref={shake}>
        <div ref={form} data-field>
          <input
            aria-label="Email"
            aria-invalid={invalid}
            aria-describedby={invalid ? "shake-error" : undefined}
            placeholder="ada@example.com"
            onChange={() => setInvalid(false)}
          />
          {invalid ? <p id="shake-error">Enter an email address.</p> : null}
        </div>
      </div>
      <Button onClick={() => setInvalid(true)}>Submit</Button>
      <Button variant="plain" onClick={() => playShake(form.current)}>
        Shake by hand
      </Button>
    </div>
  );
}
