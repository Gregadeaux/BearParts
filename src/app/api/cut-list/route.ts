import { NextResponse } from "next/server";
import { bearerAuth } from "@/lib/supabase/bearer";
import { loadCutListFiles } from "@/services/cut-list/cut-list.service";

/** Parts behind a cut-list link, for BearTools' nesting tool (Bearer auth). */
export async function GET(request: Request) {
  const auth = await bearerAuth(request);
  if (!auth) return NextResponse.json({ error: "not-signed-in" }, { status: 401 });
  try {
    const refs = new URL(request.url).searchParams.get("refs") ?? "";
    return NextResponse.json(
      { parts: await loadCutListFiles(auth.supabase, refs) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "failed" },
      { status: 500 },
    );
  }
}
