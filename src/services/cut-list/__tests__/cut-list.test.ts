import { describe, expect, it } from "vitest";
import {
  clampQuantity,
  groupByStock,
  isCutRef,
  itemFromPart,
  itemFromVersion,
  nestingUrl,
  parseCutList,
  suggestMachine,
} from "../cut-list";
import { loadCutListFiles } from "../cut-list.service";

const A = "1b4e28ba-2fa1-41d2-883f-0016d3cca427";
const B = "2b4e28ba-2fa1-41d2-883f-0016d3cca427";
const C = "3b4e28ba-2fa1-41d2-883f-0016d3cca427";

const part = (id: string, over = {}) =>
  itemFromPart({
    id,
    name: "Gusset",
    quantity: 4,
    material: "6061",
    thickness_in: 0.125,
    file_type: "dxf",
    thumb_path: null,
    method: "laser",
    ...over,
  });

describe("nestingUrl", () => {
  it("carries refs, quantities and the machine", () => {
    const version = itemFromVersion(
      { id: A, name: "Plate" },
      { id: B, version: 3, thickness_in: null, file_type: "step", thumb_path: null },
    );
    expect(version.name).toBe("Plate v3");
    const url = new URL(nestingUrl([part(A), version], "cnc"));
    expect(url.pathname).toBe("/apps/nesting");
    expect(url.searchParams.get("cut")).toBe(`p${A}x4.v${B}x1`);
    expect(url.searchParams.get("machine")).toBe("cnc");
  });
});

describe("parseCutList", () => {
  it("round-trips, and drops damaged entries", () => {
    const good = part(A);
    const bad = [
      null,
      { ...good, ref: "p1" },
      { ...good, quantity: 0 },
      { ...good, quantity: 1.5 },
      { ...good, path: "https://evil.example" },
    ];
    expect(parseCutList(JSON.stringify([good, ...bad]))).toEqual([good]);
    expect(parseCutList("{")).toEqual([]);
    expect(parseCutList("{}")).toEqual([]);
    expect(parseCutList(null)).toEqual([]);
  });
});

describe("list helpers", () => {
  it("groups by material and thickness", () => {
    const groups = groupByStock([part(A), part(B, { thickness_in: 0.25 }), part(C, { material: " 6061 " })]);
    expect(groups.map((g) => g.map((i) => i.ref))).toEqual([[`p${A}`, `p${C}`], [`p${B}`]]);
  });
  it("suggests the CNC only when most parts are routed", () => {
    expect(suggestMachine([part(A, { method: "cnc" }), part(B)])).toBe("laser");
    expect(suggestMachine([part(A, { method: "cnc" })])).toBe("cnc");
  });
  it("keeps quantities sane", () => {
    expect([0, NaN, 2.4, 9999].map(clampQuantity)).toEqual([1, 1, 2, 200]);
  });
  it("only takes real refs", () => {
    expect([`p${A}`, `v${A}`, `x${A}`, A, `p${A}x3`, 5].map(isCutRef)).toEqual([true, true, false, false, false, false]);
  });
});

describe("loadCutListFiles", () => {
  const row = { units: "in", thickness_in: 0.125 };
  const tables: Record<string, ({ id: string } & Record<string, unknown>)[]> = {
    parts: [
      { ...row, id: A, name: "Gusset", file_type: "dxf", material: "6061", file_path: "a" },
      { ...row, id: C, name: "Print", file_type: "stl", material: null, file_path: "c" },
    ],
    part_versions: [
      { ...row, id: B, version: 2, file_type: "step", file_path: "b", library_part: { id: C, name: "Plate" } },
    ],
  };
  const client = (gone: string[] = []) =>
    ({
      from: (table: string) => ({
        select: () => ({
          in: async (_: string, ids: string[]) => ({ data: tables[table].filter((r) => ids.includes(r.id)), error: null }),
        }),
      }),
      storage: {
        from: () => ({
          createSignedUrls: async (paths: string[]) => ({
            data: paths.map((path) => ({ path, signedUrl: gone.includes(path) ? "" : `https://files/${path}` })),
            error: null,
          }),
        }),
      },
    }) as unknown as Parameters<typeof loadCutListFiles>[0];

  it("returns parts in the link's order and skips what can't be cut", async () => {
    const files = await loadCutListFiles(client(), `v${B}.p${A}.p${C}.junk`);
    expect(files.map((f) => [f.ref, f.name, f.path, f.fileUrl])).toEqual([
      [`v${B}`, "Plate v2", `/library/parts/${C}`, "https://files/b"],
      [`p${A}`, "Gusset", `/parts/${A}`, "https://files/a"],
    ]);
  });
  it("leaves out parts whose file is gone", async () => {
    expect(await loadCutListFiles(client(["a"]), `p${A}`)).toEqual([]);
  });
});
