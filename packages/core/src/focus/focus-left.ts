/**
 * Calls back when the focus left `element` while it stays on the page. Chromium also
 * dispatches `focusout` on a focused element that is being removed; one microtask later
 * that element is detached.
 */
export function whenFocusLeft(element: Element | null, callback: VoidFunction): void {
  queueMicrotask(() => {
    if (element === null || element.isConnected) callback();
  });
}
