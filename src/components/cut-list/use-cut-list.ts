"use client";

import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { setCutListPanelOpen } from "./use-cut-list-panel";
import { clampQuantity, MAX_ITEMS, parseCutList, type CutListItem } from "@/services/cut-list/cut-list";

/** The cut list, kept in this browser and shared by every open tab. */
const KEY = "bearparts.cut-list";
const EMPTY: CutListItem[] = [];

let items: CutListItem[] | null = null;
const listeners = new Set<() => void>();

function read(): CutListItem[] {
  try {
    return parseCutList(localStorage.getItem(KEY));
  } catch {
    return EMPTY; // storage blocked (private mode)
  }
}

const snapshot = () => (items ??= read());
const notify = () => listeners.forEach((l) => l());

function onStorage(e: StorageEvent) {
  if (e.key !== KEY && e.key !== null) return;
  items = read();
  notify();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

function save(next: CutListItem[]) {
  items = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // still works until the tab closes
  }
  notify();
}

export const useCutList = () => useSyncExternalStore(subscribe, snapshot, () => EMPTY);

const view = { action: { label: "View", onClick: () => setCutListPanelOpen(true) } };

/** Adds a part once; a part already on the list keeps its quantity. `quiet` where the list is in view. */
export function addToCutList(item: CutListItem, { quiet = false } = {}): void {
  const list = snapshot();
  if (list.some((i) => i.ref === item.ref)) {
    toast.info(`${item.name} is already on the cut list`, view);
  } else if (list.length >= MAX_ITEMS) {
    toast.error(`A cut list holds ${MAX_ITEMS} parts`);
  } else {
    save([...list, item]);
    if (!quiet) toast.success(`${item.name} added to the cut list`, view);
  }
}

export function setCutQuantity(ref: string, quantity: number): void {
  save(snapshot().map((i) => (i.ref === ref ? { ...i, quantity: clampQuantity(quantity) } : i)));
}

export function removeFromCutList(ref: string): void {
  save(snapshot().filter((i) => i.ref !== ref));
}

export function clearCutList(): void {
  const before = snapshot();
  save(EMPTY);
  toast.success("Cut list cleared", { action: { label: "Undo", onClick: () => save(before) } });
}
