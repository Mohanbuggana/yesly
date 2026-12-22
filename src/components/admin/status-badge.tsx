import { Badge } from "@/components/ui/badge";
import type { Status } from "@/lib/constants";
import { cn } from "@/lib/utils";

const STYLE: Record<Status, { label: string; className: string }> = {
  live: { label: "Open", className: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100" },
  closed: { label: "Closed", className: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100" },
  draft: { label: "Hidden", className: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200" },
};

export function StatusBadge({ status }: { status: Status }) {
  const s = STYLE[status];
  return <Badge className={cn("border-transparent", s.className)}>{s.label}</Badge>;
}
