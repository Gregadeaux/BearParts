import { createClient } from "@/lib/supabase/server";
import { ogMeta } from "@/lib/og";
import { getProfile } from "@/services/profiles.service";
import { listParts } from "@/services/parts.service";
import { canCut } from "@/services/cut-list/cut-list";
import { AppShell } from "@/components/layout/app-shell";
import { CutListView } from "@/components/cut-list/cut-list-view";

export const metadata = ogMeta("Cut list", "Parts to nest on a sheet");

export default async function CutListPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [profile, parts] = await Promise.all([
    getProfile(supabase, user.id),
    listParts(supabase, {
      status: ["queued", "toolpaths", "slicing", "saw", "ready", "in_progress", "finishing"],
    }),
  ]);

  return (
    <AppShell
      userName={profile?.display_name ?? "Teammate"}
      userAvatar={profile?.avatar_url ?? null}
      title="Cut list"
    >
      <main className="mx-auto max-w-3xl p-4">
        <CutListView parts={parts.filter(canCut)} />
      </main>
    </AppShell>
  );
}
