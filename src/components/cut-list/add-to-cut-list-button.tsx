"use client";

import { Check, Scissors } from "lucide-react";
import type { CutListItem } from "@/services/cut-list/cut-list";
import { Button } from "@/components/ui/button";
import { addToCutList, useCutList } from "./use-cut-list";
import { setCutListPanelOpen } from "./use-cut-list-panel";

/** "Cut list": adds this part, then opens the list. */
export function AddToCutListButton({ item }: { item: CutListItem }) {
  const added = useCutList().some((i) => i.ref === item.ref);
  if (added) {
    return (
      <Button variant="outline" size="sm" onClick={() => setCutListPanelOpen(true)}>
        <Check /> On cut list
      </Button>
    );
  }
  return (
    <Button variant="outline" size="sm" onClick={() => addToCutList(item)}>
      <Scissors /> Add to cut list
    </Button>
  );
}
