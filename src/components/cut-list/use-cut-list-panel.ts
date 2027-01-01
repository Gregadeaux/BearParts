"use client";

import { useSyncExternalStore } from "react";

/** Whether the cut list panel is open. Outside React so any button or toast can open it. */
let open = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useCutListPanelOpen = () =>
  useSyncExternalStore(subscribe, () => open, () => false);

export function setCutListPanelOpen(next: boolean): void {
  open = next;
  listeners.forEach((l) => l());
}
