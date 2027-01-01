"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { nestingUrl, suggestMachine, type CutListItem, type CutMachine } from "@/services/cut-list/cut-list";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** Laser or CNC, then off to BearTools with the whole list. */
export function OpenInNesting({ items }: { items: CutListItem[] }) {
  const [picked, setPicked] = useState<CutMachine | null>(null);
  const machine = picked ?? suggestMachine(items);
  return (
    <div className="flex items-center gap-2">
      <Tabs value={machine} onValueChange={(v) => setPicked(v as CutMachine)}>
        <TabsList aria-label="Machine">
          <TabsTrigger value="laser" className="px-3">Laser</TabsTrigger>
          <TabsTrigger value="cnc" className="px-3">CNC</TabsTrigger>
        </TabsList>
      </Tabs>
      <Button
        className="flex-1"
        nativeButton={false}
        render={<a href={nestingUrl(items, machine)} target="_blank" rel="noreferrer" />}
      >
        Open in nesting tool <ExternalLink />
      </Button>
    </div>
  );
}
