"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { CutListItems } from "./cut-list-items";
import { CutListPicker } from "./cut-list-picker";
import { OpenInNesting } from "./open-in-nesting";
import { useCutList } from "./use-cut-list";
import { setCutListPanelOpen, useCutListPanelOpen } from "./use-cut-list-panel";

/** Links from other sites open the panel with this, e.g. /board#cut-list (BearTools does). */
const HASH = "#cut-list";

/** Top-bar button + slide-over cut list, like a storefront's cart. On every page. */
export function CutListPanel() {
  const open = useCutListPanelOpen();
  const [adding, setAdding] = useState(false);
  const items = useCutList();
  const pieces = items.reduce((sum, i) => sum + i.quantity, 0);

  useEffect(() => {
    if (window.location.hash !== HASH) return;
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setCutListPanelOpen(true);
  }, []);

  return (
    <Sheet
      open={open}
      onOpenChange={setCutListPanelOpen}
      onOpenChangeComplete={(isOpen) => !isOpen && setAdding(false)}
    >
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative shrink-0"
            aria-label={pieces ? `Cut list, ${pieces} ${pieces === 1 ? "piece" : "pieces"}` : "Cut list"}
            title="Cut list"
          />
        }
      >
        <Scissors />
        {pieces > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
            {pieces > 99 ? "99+" : pieces}
          </span>
        )}
      </SheetTrigger>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader className="h-13 shrink-0 flex-row items-center gap-2 border-b py-0 pr-12">
          {adding && (
            <Button
              autoFocus
              variant="ghost"
              size="icon-sm"
              className="-ml-1.5"
              aria-label="Back to cut list"
              onClick={() => setAdding(false)}
            >
              <ArrowLeft />
            </Button>
          )}
          <SheetTitle>{adding ? "Add from the board" : "Cut list"}</SheetTitle>
          {pieces > 0 && (
            <span className="text-xs text-muted-foreground">
              {pieces} {pieces === 1 ? "piece" : "pieces"}
            </span>
          )}
        </SheetHeader>
        <ScrollArea className="min-h-0 flex-1">
          <div className="p-4">
            {adding ? <CutListPicker /> : <CutListItems items={items} onAdd={() => setAdding(true)} />}
          </div>
        </ScrollArea>
        {items.length > 0 && (
          <SheetFooter className="shrink-0 border-t pb-[max(1rem,env(safe-area-inset-bottom))]">
            {adding ? (
              <Button onClick={() => setAdding(false)}>Done</Button>
            ) : (
              <OpenInNesting items={items} />
            )}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
