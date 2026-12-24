import { Button } from "@standarui/react/button";
import type { ReactNode } from "react";

const save = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 1200));

export function ButtonAction(): ReactNode {
  return (
    <Button action={save} doneText="Saved" loadingText="Saving">
      Save changes
    </Button>
  );
}
