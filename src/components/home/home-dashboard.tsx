import Link from "next/link";
import { ArrowRight, Blocks, Folder, SquareKanban, UserRound, type LucideIcon } from "lucide-react";
import type { Part, PartStatus } from "@/types/part";
import type { FavoriteFolder } from "@/services/folder-favorites.service";
import { STATUS_LABELS } from "@/components/parts/status-badge";

interface Props {
  parts: Part[];
  favorites: FavoriteFolder[];
  userId: string;
  userName: string;
}

const OPEN_PART_STATUSES = new Set([
  "queued",
  "toolpaths",
  "slicing",
  "saw",
  "ready",
  "in_progress",
  "finishing",
]);
const MAX_LIST = 5;

/** The landing page: quick stats and the signed-in user's own work. */
export function HomeDashboard({ parts, favorites, userId, userName }: Props) {
  const openParts = parts.filter((p) => OPEN_PART_STATUSES.has(p.status));
  const myParts = openParts.filter((p) => p.assigned_to === userId);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Welcome back, {userName.split(" ")[0]}</h2>
        <p className="text-sm text-muted-foreground">
          {myParts.length > 0
            ? `${myParts.length} part${myParts.length === 1 ? "" : "s"} on your plate.`
            : "Nothing assigned to you right now."}
        </p>
      </div>

      {favorites.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {favorites.map((f) => (
            <Link
              key={f.folderId}
              href={f.href}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors hover:bg-muted"
            >
              {f.subsystemId ? (
                <Blocks className="size-3.5 shrink-0 text-violet-500" />
              ) : (
                <Folder className="size-3.5 shrink-0 fill-amber-200 text-amber-500" />
              )}
              <span className="max-w-48 truncate">{f.name}</span>
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <StatCard
          href="/board"
          icon={SquareKanban}
          label="Fab queue"
          value={String(openParts.length)}
          detail={`${openParts.filter((p) => p.status === "in_progress").length} in progress`}
        />
        <StatCard
          href="/board"
          icon={UserRound}
          label="My parts"
          value={String(myParts.length)}
          detail={`${myParts.filter((p) => p.status === "in_progress").length} in progress`}
        />
      </div>

      <ListCard title="My parts" href="/board" emptyText="No parts assigned to you.">
        {myParts.slice(0, MAX_LIST).map((part) => (
          <Link
            key={part.id}
            href={`/parts/${part.id}`}
            className="flex items-center gap-2 border-t px-3 py-2 transition-colors hover:bg-muted/50"
          >
            <span className="min-w-0 flex-1 truncate text-sm">{part.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {STATUS_LABELS[part.status as PartStatus]}
            </span>
          </Link>
        ))}
      </ListCard>
    </div>
  );
}

function StatCard({
  href,
  icon: Icon,
  label,
  value,
  detail,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Link
      href={href}
      className="flex flex-col gap-1 rounded-lg border bg-card p-3.5 shadow-sm transition-colors hover:bg-muted/50"
    >
      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </span>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
      <span className="truncate text-xs text-muted-foreground">{detail}</span>
    </Link>
  );
}

function ListCard({
  title,
  href,
  emptyText,
  children,
}: {
  title: string;
  href: string;
  emptyText: string;
  children: React.ReactNode[];
}) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <div className="flex items-center justify-between px-3 py-2">
        <h3 className="text-sm font-medium">{title}</h3>
        <Link
          href={href}
          className="flex shrink-0 items-center gap-0.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          View all <ArrowRight className="size-3" />
        </Link>
      </div>
      {children.length === 0 ? (
        <p className="border-t px-3 py-6 text-center text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        children
      )}
    </div>
  );
}
