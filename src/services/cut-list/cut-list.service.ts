import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { Part } from "@/types/part";
import { listParts } from "../parts.service";
import { getFileUrls } from "../storage.service";
import { canCut, isCutRef, MAX_ITEMS } from "./cut-list";

/** Board parts that still need cutting and have a flat outline to cut. */
export async function listCuttableParts(supabase: SupabaseClient<Database>): Promise<Part[]> {
  const parts = await listParts(supabase, {
    status: ["queued", "toolpaths", "slicing", "saw", "ready", "in_progress", "finishing"],
  });
  return parts.filter(canCut);
}

/** One part as the nesting tool gets it. */
export interface CutListFile {
  ref: string;
  name: string;
  fileType: string;
  units: string;
  material: string | null;
  thicknessIn: number | null;
  path: string;
  /** signed, good for an hour */
  fileUrl: string;
}

/**
 * Look up cut-list refs ("p<id>.v<id>"), with a signed URL for each file.
 * Deleted parts, and ones that can't be cut flat, are left out.
 */
export async function loadCutListFiles(
  supabase: SupabaseClient<Database>,
  refs: string,
): Promise<CutListFile[]> {
  const wanted = refs.split(".").filter(isCutRef).slice(0, MAX_ITEMS);
  const ids = (kind: string) => wanted.filter((r) => r.startsWith(kind)).map((r) => r.slice(1));

  const [parts, versions] = await Promise.all([
    supabase
      .from("parts")
      .select("id, name, file_type, units, material, thickness_in, file_path")
      .in("id", ids("p")),
    supabase
      .from("part_versions")
      .select("id, version, file_type, units, thickness_in, file_path, library_part:library_parts (id, name)")
      .in("id", ids("v")),
  ]);
  if (parts.error) throw new Error(`Could not load cut list: ${parts.error.message}`);
  if (versions.error) throw new Error(`Could not load cut list: ${versions.error.message}`);

  const rows = [
    ...parts.data.map((p) => ({ ...p, ref: `p${p.id}`, path: `/parts/${p.id}` })),
    ...versions.data.map((v) => ({
      ...v,
      ref: `v${v.id}`,
      name: `${v.library_part.name} v${v.version}`,
      path: `/library/parts/${v.library_part.id}`,
      material: null,
    })),
  ].filter(canCut);

  const urls = await getFileUrls(supabase, rows.map((r) => r.file_path));
  const order = new Map(wanted.map((ref, i) => [ref, i]));
  return rows
    .flatMap((r) => {
      const fileUrl = urls.get(r.file_path);
      if (!fileUrl) return [];
      return [{
        ref: r.ref,
        name: r.name,
        fileType: r.file_type,
        units: r.units,
        material: r.material,
        thicknessIn: r.thickness_in,
        path: r.path,
        fileUrl,
      }];
    })
    .sort((a, b) => order.get(a.ref)! - order.get(b.ref)!);
}
