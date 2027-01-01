"use client";

import Link from "next/link";
import { Check, Scissors } from "lucide-react";
import type { CutListItem } from "@/services/cut-list/cut-list";
import { Button } from "@/components/ui/button";
import { addToCutList, useCutList } from "./use-cut-list";

/** "Cut list": adds this part, then turns into a link to the list. */
export function AddToCutListButton({ item }: { item: CutListItem }) {
  const added = useCutList().some((i) => i.ref === item.ref);
  if (added) {
    return (
      <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/cut-list" />}>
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
