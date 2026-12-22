"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Copy, ExternalLink, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { InviteForm } from "@/components/admin/invite-form";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Status } from "@/lib/constants";
import { formatLongDate, formatShortDate } from "@/lib/dates";
import type { AdminInvite, AdminRsvp } from "@/lib/invites";
import type { SiteInfo } from "@/lib/site";
import { cn } from "@/lib/utils";

const RESPONSE_LABEL = { yes: "Coming", maybe: "Maybe", no: "Can't come" } as const;
const RESPONSE_CLASS = {
  yes: "bg-emerald-100 text-emerald-900",
  maybe: "bg-amber-100 text-amber-900",
  no: "bg-zinc-200 text-zinc-800",
} as const;

export function InviteDetail({
  invite,
  rsvps,
  site,
}: {
  invite: AdminInvite;
  rsvps: AdminRsvp[];
  site: SiteInfo;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const link = `${origin}/i/${invite.slug}`;
  const c = invite.counts;
  const deadlinePassed = invite.status === "live" && invite.effectiveStatus === "closed";

  const shareText = [
    `You're invited: ${invite.title}`,
    [formatLongDate(invite.eventDate), invite.eventTime].filter(Boolean).join(" · "),
    invite.venue,
    `Please reply here: ${link}`,
  ]
    .filter(Boolean)
    .join("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy. Long-press the link to copy it.");
    }
  }

  async function setStatus(status: Status) {
    const res = await fetch(`/api/admin/invites/${invite.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) return void toast.error("Couldn't change the status");
    toast.success(
      status === "live" ? "Open for replies" : status === "closed" ? "Replies closed" : "Link hidden",
    );
    router.refresh();
  }

  async function clearDeadline() {
    const res = await fetch(`/api/admin/invites/${invite.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rsvpDeadline: null }),
    });
    if (!res.ok) return void toast.error("Couldn't clear the reply-by date");
    toast.success("Reply-by date removed. Open for replies.");
    router.refresh();
  }

  async function removeRsvp(r: AdminRsvp) {
    if (!window.confirm(`Remove ${r.guestName}'s reply?`)) return;
    const res = await fetch(`/api/admin/invites/${invite.id}/rsvps/${r.id}`, { method: "DELETE" });
    if (!res.ok) return void toast.error("Couldn't remove the reply");
    toast.success("Reply removed");
    router.refresh();
  }

  async function removeInvite() {
    if (!window.confirm(`Delete "${invite.title}" and all ${c.replies} replies? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/invites/${invite.id}`, { method: "DELETE" });
    if (!res.ok) return void toast.error("Couldn't delete the invitation");
    toast.success("Invitation deleted");
    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin"
          className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> All invitations
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">{invite.title}</h1>
          <StatusBadge status={invite.effectiveStatus} />
        </div>
        <p className="text-muted-foreground">
          {formatLongDate(invite.eventDate)}
          {invite.eventTime ? ` · ${invite.eventTime}` : ""}
          {invite.venue ? ` · ${invite.venue}` : ""}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Guests coming" value={c.attending} strong />
        <Stat label="Said yes" value={c.yes} />
        <Stat label="Maybe" value={c.maybe} />
        <Stat label="Can't come" value={c.no} />
      </div>

      <Card>
        <CardContent className="space-y-3">
          <h2 className="font-semibold">Share</h2>
          <div className="break-all rounded-lg border bg-muted/50 px-3 py-2.5 font-mono text-sm select-all">
            {origin ? link : `/i/${invite.slug}`}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="h-11" onClick={copy}>
              <Copy /> Copy link
            </Button>
            <Button
              className="h-11 bg-[#1f8f4e] text-white hover:bg-[#1a7a43]"
              nativeButton={false}
              render={
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <MessageCircle /> Share on WhatsApp
            </Button>
            <Button
              variant="outline"
              className="h-11"
              nativeButton={false}
              render={<a href={`/i/${invite.slug}`} target="_blank" rel="noopener noreferrer" />}
            >
              <ExternalLink /> Preview
            </Button>
          </div>
          {invite.status === "draft" && (
            <p className="text-sm text-muted-foreground">
              The link is hidden: guests opening it see &quot;not found&quot; until you open it for replies.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3">
          <h2 className="font-semibold">Replies</h2>
          <div className="flex flex-wrap gap-2">
            <StatusButton active={invite.status === "live"} onClick={() => setStatus("live")}>
              Open for replies
            </StatusButton>
            <StatusButton active={invite.status === "closed"} onClick={() => setStatus("closed")}>
              Close replies
            </StatusButton>
            <StatusButton active={invite.status === "draft"} onClick={() => setStatus("draft")}>
              Hide the link
            </StatusButton>
          </div>
          {deadlinePassed && (
            <p className="text-sm text-muted-foreground">
              The reply-by date ({formatShortDate(invite.rsvpDeadline!)}) has passed, so replies are closed.{" "}
              <button type="button" className="min-h-11 font-medium underline" onClick={clearDeadline}>
                Remove the date
              </button>{" "}
              to reopen.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Invitation details</h2>
            {!editing && (
              <Button variant="outline" className="h-11" onClick={() => setEditing(true)}>
                <Pencil /> Edit
              </Button>
            )}
          </div>
          {editing ? (
            <InviteForm site={site} invite={invite} onDone={() => setEditing(false)} />
          ) : (
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <Detail label="Host" value={invite.hostName} />
              <Detail label="Host WhatsApp" value={invite.hostPhone} />
              <Detail label="Address" value={invite.address} />
              <Detail label="Reply by" value={invite.rsvpDeadline ? formatShortDate(invite.rsvpDeadline) : null} />
              <Detail label="Maybe allowed" value={invite.allowMaybe ? "Yes" : "No"} />
              <Detail label="Asks headcount" value={invite.askHeadcount ? "Yes" : "No"} />
            </dl>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3">
          <h2 className="font-semibold">
            Guest list <span className="font-normal text-muted-foreground">({c.replies})</span>
          </h2>
          {rsvps.length === 0 ? (
            <p className="text-sm text-muted-foreground">No replies yet. Share the link to get started.</p>
          ) : (
            <ul className="divide-y">
              {rsvps.map((r) => (
                <li key={r.id} className="flex items-start gap-3 py-3">
                  <span
                    className={cn(
                      "mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold",
                      RESPONSE_CLASS[r.response],
                    )}
                  >
                    {RESPONSE_LABEL[r.response]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">
                      {r.guestName}
                      {r.response !== "no" && (
                        <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">
                          × {r.headcount}
                        </span>
                      )}
                    </div>
                    {r.guestPhone && (
                      <a href={`tel:${r.guestPhone}`} className="text-sm text-muted-foreground hover:underline">
                        {r.guestPhone}
                      </a>
                    )}
                    {r.note && <p className="mt-1 text-sm whitespace-pre-wrap">{r.note}</p>}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 shrink-0"
                    aria-label={`Remove ${r.guestName}'s reply`}
                    onClick={() => removeRsvp(r)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="pt-2">
        <Button variant="destructive" className="h-11" onClick={removeInvite}>
          <Trash2 /> Delete invitation
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <Card className={cn(strong && "border-foreground/20")}>
      <CardContent>
        <div className={cn("text-3xl font-bold tabular-nums", strong && "text-primary")}>{value}</div>
        <div className="text-sm text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
  );
}

function StatusButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant={active ? "default" : "outline"}
      className="h-11"
      aria-pressed={active}
      onClick={active ? undefined : onClick}
    >
      {children}
    </Button>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="whitespace-pre-wrap">{value || "—"}</dd>
    </div>
  );
}
