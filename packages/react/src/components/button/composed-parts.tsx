import type { ReactNode } from "react";
import { CheckMark } from "../check-mark";
import { ButtonContext, ButtonLoadingIndicator } from "./button";

export function DoneMark(): ReactNode {
  const api = ButtonContext.usePart("Button");
  return <CheckMark drawn={api.status === "done"} />;
}

// The indicator outlives the work by its minimum, so `loading` alone cannot decide.
export function BusyIndicator(): ReactNode {
  const api = ButtonContext.usePart("Button");
  return api.loading || api.getLoadingIndicatorProps().hidden !== true ? (
    <ButtonLoadingIndicator />
  ) : null;
}
