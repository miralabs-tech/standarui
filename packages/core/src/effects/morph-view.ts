import { resolveEnvironment } from "../environment/environment";

export interface MorphViewOptions {
  /** Where reduced motion is read from. Defaults to the document element. */
  readonly node?: HTMLElement | null | undefined;
}

export async function morphView(
  update: () => unknown,
  options: MorphViewOptions = {},
): Promise<void> {
  const node = options.node ?? (typeof document === "undefined" ? null : document.documentElement);
  const doc = node?.ownerDocument;
  if (
    !doc ||
    typeof doc.startViewTransition !== "function" ||
    resolveEnvironment(node).reducedMotion
  ) {
    await update();
    return;
  }
  const transition = doc.startViewTransition(async () => {
    await update();
  });
  // A skipped transition rejects `ready`; a failed update is reported by
  // `updateCallbackDone` and would be reported a second time by `finished`.
  const ignore = (): void => {};
  transition.ready.catch(ignore);
  const finished = transition.finished.catch(ignore);
  await transition.updateCallbackDone;
  await finished;
}
