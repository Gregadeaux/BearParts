import type { AnalyzedDxf } from "@/services/dxf/analysis.service";
import { dist } from "@/services/dxf/geometry";
import { buildLoops } from "@/services/dxf/loop-builder";
import { entitiesBBox } from "@/services/dxf/render.service";
import type { NormalizedEntity, Point } from "@/types/geometry";

// Opposite and perpendicular edges vote for the same pair of caliper axes.
// Use actual profile edges, since even a tight enclosing rectangle can run
// along the empty diagonal between the tips of an L-shaped bracket.
function profileRotation({ entities }: AnalyzedDxf): number {
  // Convex profiles have no tooling constraints and may be absent from pockets.
  const loops = buildLoops(entities);
  if (!loops.length) return 0;
  const loop = loops.reduce((a, b) => Math.abs(a.area) >= Math.abs(b.area) ? a : b);
  // Standalone circles aren't loops. A slot inside a disk isn't its outline.
  if (entities.some((e) => e.kind === "circle" && Math.PI * e.radius ** 2 > Math.abs(loop.area))) return 0;

  const quarter = Math.PI / 2;
  const groups = new Map<number, { angle: number; length: number; longest: number }>();
  let total = 0;
  for (const s of loop.segments) {
    if (s.kind !== "line") continue;
    const length = dist(s.a, s.b);
    const direction = Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x);
    const angle = direction - Math.round(direction / quarter) * quarter;
    // Group to 0.01 degree for DXF coordinate noise, but use the longest
    // edge's unrounded angle so long parts stay accurate to the thou.
    const key = Math.round((angle / quarter + 1) * 9000) % 9000;
    const group = groups.get(key) ?? { angle, length: 0, longest: 0 };
    group.length += length;
    total += length;
    if (length > group.longest) {
      group.longest = length;
      group.angle = angle;
    }
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    if (group.length > total / 2) return -group.angle;
  }
  return 0; // no dominant axes
}

/** Shared by Verify and drawing sheets. Keep viewer and CAM coordinates untouched. */
export function measurementDxf(dxf: AnalyzedDxf): AnalyzedDxf {
  const angle = profileRotation(dxf);
  if (Math.abs(angle) < 1e-10) return dxf;
  const c = Math.cos(angle), s = Math.sin(angle);
  const rotate = ({ x, y }: Point) => ({ x: c * x - s * y, y: s * x + c * y });
  const entities = dxf.entities.map((e): NormalizedEntity => {
    switch (e.kind) {
      case "line":
        return { ...e, a: rotate(e.a), b: rotate(e.b) };
      case "circle":
        return { ...e, center: rotate(e.center) };
      case "arc":
        return { ...e, center: rotate(e.center), startAngle: e.startAngle + angle, endAngle: e.endAngle + angle };
      case "polyline":
        return { ...e, vertices: e.vertices.map((v) => ({ ...rotate(v), bulge: v.bulge })) };
      case "path":
        return { ...e, points: e.points.map(rotate) };
    }
  });
  const { analysis } = dxf;
  return {
    entities,
    analysis: {
      ...analysis,
      boundingBox: entitiesBBox(entities),
      holes: analysis.holes.map((h) => ({ ...h, center: rotate(h.center) })),
      pockets: analysis.pockets.map((p) => ({ ...p, sharpCorners: p.sharpCorners.map(rotate) })),
    },
  };
}
