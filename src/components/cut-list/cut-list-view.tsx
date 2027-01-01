"use client";

import { Scissors } from "lucide-react";
import { groupByStock } from "@/services/cut-list/cut-list";
import { formatInches } from "@/lib/format";
import type { Part } from "@/types/part";
import { Button } from "@/components/ui/button";
import { CutListPicker } from "./cut-list-picker";
import { CutListRow } from "./cut-list-row";
import { OpenInNesting } from "./open-in-nesting";
import { clearCutList, useCutList } from "./use-cut-list";

/** The cut list grouped by stock, and the board parts to add to it. */
export function CutListView({ parts }: { parts: Part[] }) {
  const items = useCutList();
  const groups = groupByStock(items);
  const total = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="space-y-6">
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border px-4 py-10 text-center text-muted-foreground">
          <Scissors className="size-6" />
          <p className="text-sm">Your cut list is empty.</p>
          <p className="max-w-sm text-xs">Add parts, then open them in the nesting tool to fit them on a sheet.</p>
        </div>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">
              To cut
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                {total} {total === 1 ? "piece" : "pieces"}
              </span>
            </h2>
            <Button variant="ghost" size="sm" onClick={clearCutList}>
              Clear
            </Button>
          </div>
          {groups.map((group) => {
            const [{ ref, material, thicknessIn }] = group;
            const stock = [material, thicknessIn ? formatInches(thicknessIn) : null].filter(Boolean).join(" · ");
            return (
              <div key={ref} className="space-y-1.5">
                <h3 className="text-xs font-medium text-muted-foreground">{stock || "No material or thickness set"}</h3>
                <ul className="divide-y rounded-lg border">
                  {group.map((item) => (
                    <CutListRow key={item.ref} item={item} />
                  ))}
                </ul>
              </div>
            );
          })}
          <OpenInNesting items={items} />
          {groups.length > 1 && (
            <p className="text-xs text-muted-foreground">
              Different stock can&apos;t share a sheet. The nesting tool does one at a time.
            </p>
          )}
        </section>
      )}
      <CutListPicker parts={parts} />
    </div>
  );
}
