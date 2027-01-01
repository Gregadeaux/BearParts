"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { itemFromPart } from "@/services/cut-list/cut-list";
import { methodMeta, type Part } from "@/types/part";
import { formatInches } from "@/lib/format";
import { PartThumb } from "@/components/parts/part-thumb";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { addToCutList, removeFromCutList, useCutList } from "./use-cut-list";

/** Board parts that still need cutting: tap to put one on the list, tap again to take it off. */
export function CutListPicker({ parts }: { parts: Part[] }) {
  const [query, setQuery] = useState("");
  const listed = new Set(useCutList().map((i) => i.ref));
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = parts.filter((p) => {
    const text = `${p.name} ${p.material ?? ""} ${methodMeta(p.method).label}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">Add parts from the board</h2>
      <InputGroup>
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label="Search parts"
          placeholder="Name, material or machine"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </InputGroup>
      {shown.length === 0 ? (
        <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
          {parts.length === 0 ? "No DXF or STEP parts are waiting on the board." : "No parts match."}
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {shown.map((part) => {
            const item = itemFromPart(part);
            const on = listed.has(item.ref);
            const facts = [
              methodMeta(part.method).label,
              part.material,
              part.thickness_in ? formatInches(part.thickness_in) : null,
              part.quantity > 1 ? `×${part.quantity}` : null,
            ].filter(Boolean);
            return (
              <li key={part.id} className="flex items-center gap-3 p-2.5">
                <PartThumb path={part.thumb_path} fileType={part.file_type} className="size-10" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{part.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{facts.join(" · ")}</p>
                </div>
                <Button
                  variant={on ? "secondary" : "outline"}
                  size="sm"
                  aria-pressed={on}
                  aria-label={`${on ? "Remove" : "Add"} ${part.name}`}
                  onClick={() => (on ? removeFromCutList(item.ref) : addToCutList(item))}
                >
                  {on ? <Check /> : <Plus />} {on ? "Added" : "Add"}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        For a part that isn&apos;t on the board, open it in the{" "}
        <Link href="/library" className="underline underline-offset-2 hover:text-foreground">library</Link> and add it
        there.
      </p>
    </section>
  );
}
