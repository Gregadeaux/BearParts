import type { Part, PartMethod } from "@/types/part";
import type { PartVersion } from "@/types/library";
import { defaultMethodFor } from "@/types/part";

/**
 * Cut list: parts + quantities picked for one trip to the laser or CNC, handed
 * to the nesting tool in BearTools as a link. Pure functions; the list itself
 * lives in this browser (components/cut-list/use-cut-list.ts).
 */

export type CutMachine = "laser" | "cnc";

export interface CutListItem {
  /** "p" + board part id, or "v" + library version id */
  ref: string;
  name: string;
  /** its page on this site */
  path: string;
  quantity: number;
  material: string | null;
  thicknessIn: number | null;
  fileType: string;
  thumbPath: string | null;
  method: PartMethod;
}

/** The nesting tool's own limits (BearTools: src/app/apps/nesting/_lib). */
export const MAX_ITEMS = 100;
export const MAX_QUANTITY = 200;

const REF = /^[pv][0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const isCutRef = (value: unknown): value is string => typeof value === "string" && REF.test(value);

/** Only flat outlines can be nested. */
export const canCut = ({ file_type }: { file_type: string }) => file_type === "dxf" || file_type === "step";

export const clampQuantity = (n: number) => Math.min(MAX_QUANTITY, Math.max(1, Math.round(n) || 1));

type BoardPart = Pick<
  Part,
  "id" | "name" | "quantity" | "material" | "thickness_in" | "file_type" | "thumb_path" | "method"
>;

export function itemFromPart(part: BoardPart): CutListItem {
  return {
    ref: `p${part.id}`,
    name: part.name,
    path: `/parts/${part.id}`,
    quantity: clampQuantity(part.quantity),
    material: part.material,
    thicknessIn: part.thickness_in,
    fileType: part.file_type,
    thumbPath: part.thumb_path,
    method: part.method as PartMethod,
  };
}

type LibraryVersion = Pick<PartVersion, "id" | "version" | "thickness_in" | "file_type" | "thumb_path">;

export function itemFromVersion(part: { id: string; name: string }, version: LibraryVersion): CutListItem {
  return {
    ref: `v${version.id}`,
    name: `${part.name} v${version.version}`,
    path: `/library/parts/${part.id}`,
    quantity: 1,
    material: null,
    thicknessIn: version.thickness_in,
    fileType: version.file_type,
    thumbPath: version.thumb_path,
    method: defaultMethodFor(version.file_type),
  };
}

/** What was saved in the browser. Anything damaged is dropped, not fatal. */
export function parseCutList(raw: string | null): CutListItem[] {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.filter(
    (i): i is CutListItem =>
      Boolean(i) &&
      isCutRef(i.ref) &&
      typeof i.name === "string" &&
      typeof i.path === "string" &&
      i.path.startsWith("/") &&
      Number.isInteger(i.quantity) &&
      i.quantity >= 1 &&
      i.quantity <= MAX_QUANTITY,
  );
}

const stockKey = (i: CutListItem) => `${i.material?.trim().toLowerCase() ?? ""}|${i.thicknessIn?.toFixed(3) ?? ""}`;

/** Parts that can share a sheet: same material, same thickness. Keeps the list's order. */
export function groupByStock(items: CutListItem[]): CutListItem[][] {
  const groups = new Map<string, CutListItem[]>();
  for (const item of items) {
    const key = stockKey(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()];
}

/** CNC only when most of the list is routed; everything else defaults to the laser. */
export const suggestMachine = (items: CutListItem[]): CutMachine =>
  items.filter((i) => i.method === "cnc").length * 2 > items.length ? "cnc" : "laser";

const BEARTOOLS_URL = process.env.NEXT_PUBLIC_BEARTOOLS_URL ?? "https://beartools.fly.dev";

/**
 * The nesting tool reads this in BearTools' src/app/apps/nesting/_lib/cut-link.ts,
 * then fetches the parts from /api/cut-list. Change both together.
 */
export function nestingUrl(items: CutListItem[], machine: CutMachine): string {
  const cut = items.map((i) => `${i.ref}x${i.quantity}`).join(".");
  return `${BEARTOOLS_URL}/apps/nesting?cut=${cut}&machine=${machine}`;
}
