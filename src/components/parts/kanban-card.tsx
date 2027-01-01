"use client";

import Link from "next/link";
import type { Part } from "@/types/part";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { MethodBadge, PriorityBadge, StatusBadge } from "./status-badge";
import { PartThumb } from "./part-thumb";
import { VerificationBadge } from "@/components/verify/verification-badge";
import { addToCutList } from "@/components/cut-list/use-cut-list";
import { canCut, itemFromPart } from "@/services/cut-list/cut-list";
import { formatDate, formatInches, initials } from "@/lib/format";

interface Props {
  part: Part;
  /** show the method chip (cross-method board views) */
  showMethod?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onArchive?: () => void;
  onRequestDelete?: () => void;
}

/** One kanban card. Assignee's profile circle sits on the top-right corner. */
export function KanbanCard({ part, showMethod, onDragStart, onArchive, onRequestDelete }: Props) {
  const bb = part.analysis?.boundingBox;
  const card = (
    <div className="relative" draggable={Boolean(onDragStart)} onDragStart={onDragStart}>
      <Link href={`/parts/${part.id}`} className="block" draggable={false}>
        <Card className="gap-1.5 border-border/80 p-3 shadow-sm transition-all hover:bg-accent/50 hover:shadow-md">
          <PartThumb
            path={part.thumb_path}
            fileType={part.file_type}
            alt={`${part.name} preview`}
            className="h-24 w-full"
          />
          <p className={`min-w-0 truncate text-sm font-medium ${part.assignee ? "pr-7" : ""}`}>
            {part.name}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {part.file_type === "stl" && <span className="font-medium">3DP</span>}
            {part.file_type === "step" && <span className="font-medium">STEP</span>}
            {part.file_type === "pdf" && <span className="font-medium">PDF</span>}
            {part.quantity > 1 && <span>×{part.quantity}</span>}
            {part.material && <span className="truncate">{part.material}</span>}
            {bb && (
              <span className="tabular-nums">
                {formatInches(bb.width)} × {formatInches(bb.height)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {showMethod && <MethodBadge method={part.method} />}
            <PriorityBadge priority={part.priority as never} />
            {part.status === "rejected" && <StatusBadge status="rejected" />}
            <VerificationBadge result={part.verification_result} compact />
            <span className="ml-auto text-xs text-muted-foreground">{formatDate(part.created_at)}</span>
          </div>
        </Card>
      </Link>

      {part.assignee && (
        <Avatar
          className="pointer-events-none absolute right-2.5 top-2.5 size-6"
          title={part.assignee.display_name}
        >
          {part.assignee.avatar_url && (
            <AvatarImage
              src={part.assignee.avatar_url}
              alt={part.assignee.display_name}
              referrerPolicy="no-referrer"
            />
          )}
          <AvatarFallback className="text-[10px]">
            {initials(part.assignee.display_name)}
          </AvatarFallback>
        </Avatar>
      )}
    </div>
  );

  const cuttable = canCut(part);
  if (!cuttable && !onArchive && !onRequestDelete) return card;

  return (
    <ContextMenu>
      <ContextMenuTrigger>{card}</ContextMenuTrigger>
      <ContextMenuContent>
        {cuttable && (
          <ContextMenuItem onClick={() => addToCutList(itemFromPart(part))}>Add to cut list</ContextMenuItem>
        )}
        {cuttable && (onArchive || onRequestDelete) && <ContextMenuSeparator />}
        {onArchive && <ContextMenuItem onClick={onArchive}>Archive</ContextMenuItem>}
        {onArchive && onRequestDelete && <ContextMenuSeparator />}
        {onRequestDelete && (
          <ContextMenuItem variant="destructive" onClick={onRequestDelete}>
            Delete…
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
