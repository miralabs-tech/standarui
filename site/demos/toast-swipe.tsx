import { Button } from "@standarui/react/button";
import { createToaster, Toast } from "@standarui/react/toast";
import type { ReactNode } from "react";

const toaster = createToaster({ duration: 8000 });

export function ToastSwipe(): ReactNode {
  return (
    <>
      <Button
        onClick={() =>
          toaster.create({
            type: "success",
            title: "Draft saved",
            description: "Swipe it away on a touch screen.",
            action: { label: "Undo", onClick: () => undefined },
          })
        }
      >
        Show a toast
      </Button>
      <Toast toaster={toaster} />
    </>
  );
}
