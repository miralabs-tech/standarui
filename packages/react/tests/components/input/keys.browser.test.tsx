import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DialogContent,
  DialogPortal,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
} from "../../../src/components/dialog/dialog";
import { Input } from "../../../src/components/input/composed";
import { NavProvider } from "../../../src/nav";
import { fire, mount, realKey, settle, unmountAll, waitFor } from "../../render-harness";

afterEach(() => {
  unmountAll();
});

function control(): HTMLInputElement {
  return document.querySelector<HTMLInputElement>(
    '[data-part~="input:control"]',
  ) as HTMLInputElement;
}

describe("input keys in React, inside a dialog", () => {
  for (const provider of [false, true]) {
    const where = provider ? "under a NavProvider" : "without a provider";

    it(`commits on Enter, cancels on Escape and leaves the dialog open, ${where}`, async () => {
      const onCommit = vi.fn();
      const onCancel = vi.fn();
      const onDismiss = vi.fn();
      const onSubmit = vi.fn();
      const scene = (
        <DialogRoot defaultOpen onDismiss={onDismiss}>
          <DialogPortal>
            <DialogPositioner>
              <DialogContent>
                <DialogTitle>Rename</DialogTitle>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    onSubmit();
                  }}
                >
                  <Input aria-label="Name" onCommit={onCommit} onCancel={onCancel} />
                </form>
              </DialogContent>
            </DialogPositioner>
          </DialogPortal>
        </DialogRoot>
      );
      mount(provider ? <NavProvider>{scene}</NavProvider> : scene);
      await settle();
      await waitFor(() => expect(document.activeElement).not.toBe(document.body));
      fire(() => control().focus());

      await realKey("ada{Enter}");
      expect(onCommit).toHaveBeenCalledExactlyOnceWith({ value: "ada" });
      expect(onSubmit).not.toHaveBeenCalled();

      await realKey("{Escape}");
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(onDismiss).not.toHaveBeenCalled();
    });
  }
});
