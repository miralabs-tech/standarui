import { timeout } from "../dom/raf";

export interface DeferralTiming {
  readonly delay: number;
  readonly minDuration: number;
}

export interface Deferral {
  shown(): boolean;
  start(win: Window | null, timing: DeferralTiming): void;
  end(): void;
  dispose(): void;
}

export function createDeferral(onTimer: VoidFunction): Deferral {
  let shown = false;
  let held = false;
  let ending = false;
  let cancel: VoidFunction | undefined;

  const show = (win: Window | null, minDuration: number): void => {
    shown = true;
    cancel = undefined;
    if (win === null || minDuration <= 0) return;
    held = true;
    cancel = timeout(
      win,
      () => {
        held = false;
        cancel = undefined;
        if (!ending) return;
        shown = false;
        onTimer();
      },
      minDuration,
    );
  };

  return {
    shown: () => shown,
    start(win, { delay, minDuration }) {
      ending = false;
      if (shown || cancel !== undefined) return;
      if (delay <= 0) show(win, minDuration);
      else if (win !== null) {
        cancel = timeout(
          win,
          () => {
            show(win, minDuration);
            onTimer();
          },
          delay,
        );
      }
    },
    end() {
      ending = true;
      if (held) return;
      cancel?.();
      cancel = undefined;
      shown = false;
    },
    dispose() {
      cancel?.();
      cancel = undefined;
      shown = false;
      held = false;
      ending = false;
    },
  };
}
