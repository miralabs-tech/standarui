import type { ReactNode } from "react";
import { CheckMark } from "../check-mark";
import { ButtonContext, ButtonLoadingIndicator } from "./button";

export function DoneMark(): ReactNode {
  const api = ButtonContext.usePart("Button");
  return <CheckMark drawn={api.status === "done"} />;
}

export function BusyIndicator(): ReactNode {
  const api = ButtonContext.usePart("Button");
  return api.loading ? <ButtonLoadingIndicator /> : null;
}
