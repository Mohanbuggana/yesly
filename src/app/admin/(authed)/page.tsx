import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { NewInvitation } from "@/components/admin/new-invitation";
import { StatusBadge } from "@/components/admin/status-badge";
import { db } from "@/lib/db";
import { formatShortDate } from "@/lib/dates";
import { env } from "@/lib/env";
import { listInvites } from "@/lib/invites";
import { siteInfo } from "@/lib/site";
import { PALETTES } from "@/lib/themes";

export const metadata = { title: "Invitations" };

export default async function AdminHome() {
  const invites = await listInvites(db(), env().APP_TIMEZONE);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Invitations</h1>
      </div>
      <NewInvitation site={siteInfo()} />

      {invites.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-background p-10 text-center text-muted-foreground">
          No invitations yet. Make one, share the link on WhatsApp, and the replies land here.
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-background">
          {invites.map((inv) => (
            <li key={inv.id}>
              <Link
                href={`/admin/${inv.id}`}
                className="flex min-h-16 items-center gap-3 px-4 py-3 transition hover:bg-muted/60"
              >
                <span
                  className="size-3.5 shrink-0 rounded-full border border-black/10"
                  style={{ background: PALETTES[inv.theme].swatch }}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{inv.title}</div>
                  <div className="text-sm text-muted-foreground">
                    {formatShortDate(inv.eventDate)}
                    {inv.eventTime ? ` · ${inv.eventTime}` : ""}
                  </div>
                </div>
                <div className="text-right text-sm tabular-nums">
                  <div className="font-semibold">{inv.counts.attending}</div>
                  <div className="text-muted-foreground">coming</div>
                </div>
                <StatusBadge status={inv.effectiveStatus} />
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
