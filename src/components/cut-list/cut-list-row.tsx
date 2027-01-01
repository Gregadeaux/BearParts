"use client";

import Link from "next/link";
import { X } from "lucide-react";
import type { CutListItem } from "@/services/cut-list/cut-list";
import { PartThumb } from "@/components/parts/part-thumb";
import { Button } from "@/components/ui/button";
import { QuantityStepper } from "./quantity-stepper";
import { removeFromCutList, setCutQuantity } from "./use-cut-list";
import { setCutListPanelOpen } from "./use-cut-list-panel";

/** One part on the cut list. */
export function CutListRow({ item }: { item: CutListItem }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 p-2.5">
      <PartThumb path={item.thumbPath} fileType={item.fileType} className="size-12" />
      <Link
        href={item.path}
        onClick={() => setCutListPanelOpen(false)}
        className="min-w-24 flex-1 text-sm font-medium wrap-anywhere underline-offset-2 hover:underline"
      >
        {item.name}
      </Link>
      <div className="ml-auto flex items-center gap-1">
        <QuantityStepper name={item.name} value={item.quantity} onChange={(n) => setCutQuantity(item.ref, n)} />
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Remove ${item.name}`}
          onClick={() => removeFromCutList(item.ref)}
        >
          <X />
        </Button>
      </div>
    </li>
  );
}
