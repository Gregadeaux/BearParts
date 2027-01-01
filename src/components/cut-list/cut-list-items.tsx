"use client";

import { Plus, Scissors } from "lucide-react";
import { groupByStock, type CutListItem } from "@/services/cut-list/cut-list";
import { formatInches } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { CutListRow } from "./cut-list-row";
import { clearCutList } from "./use-cut-list";

/** What's on the cut list, grouped by stock. */
export function CutListItems({ items, onAdd }: { items: CutListItem[]; onAdd: () => void }) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-14 text-center text-muted-foreground">
        <Scissors className="size-6" />
        <p className="text-sm">Your cut list is empty.</p>
        <p className="max-w-64 text-xs">Add parts, then open them in the nesting tool to fit them on a sheet.</p>
        <Button size="sm" className="mt-2" onClick={onAdd}>
          <Plus /> Add from the board
        </Button>
      </div>
    );
  }

  const groups = groupByStock(items);
  return (
    <div className="space-y-4">
      {groups.map((group) => {
        const [{ ref, material, thicknessIn }] = group;
        const stock = [material, thicknessIn ? formatInches(thicknessIn) : null].filter(Boolean).join(" · ");
        return (
          <section key={ref} className="space-y-1.5">
            <h3 className="text-xs font-medium text-muted-foreground">{stock || "No material or thickness set"}</h3>
            <ul className="divide-y rounded-lg border">
              {group.map((item) => (
                <CutListRow key={item.ref} item={item} />
              ))}
            </ul>
          </section>
        );
      })}
      {groups.length > 1 && (
        <p className="text-xs text-muted-foreground">
          Different stock can&apos;t share a sheet. The nesting tool does one at a time.
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" size="sm" onClick={onAdd}>
          <Plus /> Add from the board
        </Button>
        <Button variant="ghost" size="sm" onClick={clearCutList}>
          Clear
        </Button>
      </div>
    </div>
  );
}
