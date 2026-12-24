"use client";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

export default function PendingPage() {
  async function signOut() {
    const { error } = await createClient().auth.signOut({ scope: "local" });
    if (error) return toast.error("Could not sign out. Try again.");
    window.location.replace("/login");
  }

  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <section className="max-w-sm space-y-4 rounded-xl border p-6 text-center">
        <h1 className="text-xl font-semibold">Waiting for admin approval</h1>
        <p className="text-sm text-muted-foreground">
          You’re signed in. A BearParts admin needs to approve your account
          before you can see team projects.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => window.location.reload()}>Check access</Button>
          <Button variant="outline" onClick={signOut}>Sign out</Button>
        </div>
      </section>
    </main>
  );
}
