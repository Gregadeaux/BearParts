import { describe, expect, it } from "vitest";
import { analyzeDxfText } from "@/services/dxf/analysis.service";
import { arc, circle, dxf, line, lwpolyline, rect } from "@/services/dxf/__tests__/fixtures";
import { measurementDxf } from "../dxf-measurement";
import { keyDimensionsFromAnalysis } from "../key-dimensions";

const parse = (...entities: string[]) => analyzeDxfText(dxf({ insunits: 1, entities }));

describe("DXF measurement axes", () => {
  it.each([-38, 17, 45, 81, 152])("measures a rounded L bracket rotated %i degrees", (deg) => {
    const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
    const pt = (x: number, y: number): [number, number] => [10 + c * x - s * y, -4 + s * x + c * y];
    const raw = parse(
      lwpolyline([pt(0, 0), [...pt(5, 0), 1], pt(5, 1), pt(1, 1), [...pt(1, 3), 1], pt(0, 3)]),
      ...[1, 2, 3].map((x) => circle(...pt(x, 0.5), 0.1)),
    );
    const original = structuredClone(raw);
    const { analysis, entities } = measurementDxf(raw);
    expect(raw).toEqual(original);
    const dims = keyDimensionsFromAnalysis(analysis);
    expect(dims.slice(0, 3).map((d) => d.nominal)).toEqual([5.5, 3.5, 0.2]);
    expect(dims).toContainEqual(expect.objectContaining({ kind: "hole_spacing", nominal: 1 }));
    expect(entities[1]).toMatchObject({ kind: "circle", center: analysis.holes[0].center });
    expect(dims[2].feature).toMatchObject({ centers: analysis.holes.map((h) => h.center) });
  });

  it("includes the tips of separate end arcs spanning zero degrees", () => {
    const degrees = Math.atan2(3, 4) * 180 / Math.PI;
    const raw = parse(
      line(0.6, -0.8, 4.6, 2.2), arc(4, 3, 1, degrees + 270, degrees + 90),
      line(3.4, 3.8, -0.6, 0.8), arc(0, 0, 1, degrees + 90, degrees + 270),
    );
    expect(keyDimensionsFromAnalysis(measurementDxf(raw).analysis).slice(0, 2).map((d) => d.nominal))
      .toEqual([7, 2]);
  });

  it("leaves axis-aligned, circular and ambiguous profiles alone", () => {
    for (const raw of [
      parse(rect(0, 0, 2, 5)),
      parse(circle(0, 0, 2), lwpolyline([[0, 1], [1, 0], [0, -1], [-1, 0]])),
      parse(lwpolyline([[0, 0], [2, 1], [0, 3]])),
    ]) {
      expect(measurementDxf(raw)).toBe(raw);
    }
  });
});
