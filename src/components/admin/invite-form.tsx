"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImagePlus, Sparkles, Trash2 } from "lucide-react";
import { InviteCard, type CardInvite } from "@/components/invite/invite-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { THEMES, type Theme } from "@/lib/constants";
import { todayIso } from "@/lib/dates";
import type { AdminInvite } from "@/lib/invites";
import { resizeForUpload } from "@/lib/resize-image";
import type { SiteInfo } from "@/lib/site";
import { PALETTES } from "@/lib/themes";
import { cn } from "@/lib/utils";

type Values = {
  title: string;
  hostName: string;
  hostPhone: string;
  eventDate: string;
  eventTime: string;
  rsvpDeadline: string;
  venue: string;
  address: string;
  message: string;
  theme: Theme;
  allowMaybe: boolean;
  askHeadcount: boolean;
};

function initialValues(inv?: AdminInvite): Values {
  return {
    title: inv?.title ?? "",
    hostName: inv?.hostName ?? "",
    hostPhone: inv?.hostPhone ?? "",
    eventDate: inv?.eventDate ?? todayIso(), // local date built by hand, never toISOString()
    eventTime: inv?.eventTime ?? "",
    rsvpDeadline: inv?.rsvpDeadline ?? "",
    venue: inv?.venue ?? "",
    address: inv?.address ?? "",
    message: inv?.message ?? "",
    theme: inv?.theme ?? "marigold",
    allowMaybe: inv?.allowMaybe ?? true,
    askHeadcount: inv?.askHeadcount ?? true,
  };
}

async function errorText(res: Response): Promise<string> {
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (res.status === 413) return data.error ?? "That photo is too large";
  return data.error ?? `Request failed (${res.status})`;
}

export function InviteForm({
  site,
  invite,
  onDone,
}: {
  site: SiteInfo;
  invite?: AdminInvite; // present = edit mode
  onDone?: () => void;
}) {
  const router = useRouter();
  const editing = Boolean(invite);
  const [v, setV] = useState<Values>(() => initialValues(invite));
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(
    invite?.hasImage ? `/api/admin/invites/${invite.id}/image` : null,
  );
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const set = <K extends keyof Values>(k: K, val: Values[K]) => setV((s) => ({ ...s, [k]: val }));

  const previewInvite: CardInvite = useMemo(
    () => ({
      slug: null,
      hostName: v.hostName || null,
      title: v.title,
      eventDate: v.eventDate,
      eventTime: v.eventTime || null,
      venue: v.venue || null,
      address: v.address || null,
      message: v.message || null,
      theme: v.theme,
      hasImage: Boolean(photoUrl),
      allowMaybe: v.allowMaybe,
      askHeadcount: v.askHeadcount,
      rsvpDeadline: v.rsvpDeadline || null,
      status: "live",
      counts: null,
    }),
    [v, photoUrl],
  );

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    const resized = await resizeForUpload(file);
    if (!editing) {
      setPhoto(resized);
      return;
    }
    // Edit mode: photo changes save immediately.
    setPhotoBusy(true);
    try {
      const fd = new FormData();
      fd.append("image", resized);
      const res = await fetch(`/api/admin/invites/${invite!.id}/image`, { method: "PUT", body: fd });
      if (!res.ok) {
        toast.error(await errorText(res)); // old photo stays
        return;
      }
      setPhoto(resized);
      toast.success("Photo updated");
      router.refresh();
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removePhoto() {
    if (!editing) {
      setPhoto(null);
      setPhotoUrl(null);
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setPhotoBusy(true);
    try {
      const res = await fetch(`/api/admin/invites/${invite!.id}/image`, { method: "DELETE" });
      if (!res.ok) return void toast.error(await errorText(res));
      setPhoto(null);
      setPhotoUrl(null);
      toast.success("Photo removed");
      router.refresh();
    } finally {
      setPhotoBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!v.title.trim()) return void toast.error("Give the invitation a title");
    if (!v.eventDate) return void toast.error("Pick the event date");
    setBusy(true);
    try {
      if (editing) {
        const res = await fetch(`/api/admin/invites/${invite!.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...v, rsvpDeadline: v.rsvpDeadline || null }),
        });
        if (!res.ok) return void toast.error(await errorText(res));
        toast.success("Saved — the same link shows the new details");
        router.refresh();
        onDone?.();
      } else {
        const fd = new FormData();
        for (const [k, val] of Object.entries(v)) fd.append(k, String(val));
        if (photo) fd.append("image", photo);
        const res = await fetch("/api/admin/invites", { method: "POST", body: fd });
        if (!res.ok) return void toast.error(await errorText(res));
        const { id } = (await res.json()) as { id: string };
        router.push(`/admin/${id}`);
      }
    } catch {
      toast.error("No connection");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
      <form onSubmit={submit} className="space-y-5">
        {editing && (
          <p className="rounded-lg border bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
            Photo changes save right away. Text changes need <strong>Save changes</strong>. The link stays the same
            and no reply is lost.
          </p>
        )}

        <Field label="Title" htmlFor="title">
          <Input
            id="title"
            required
            maxLength={255}
            value={v.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="Aarav's 5th Birthday"
            className="h-11 text-base"
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Host name" htmlFor="hostName">
            <Input
              id="hostName"
              maxLength={255}
              value={v.hostName}
              onChange={(e) => set("hostName", e.target.value)}
              placeholder="The Sharma family"
              className="h-11 text-base"
            />
          </Field>
          <Field label="Host WhatsApp" htmlFor="hostPhone" hint="Gets a ping for the first 10 replies (if set up)">
            <Input
              id="hostPhone"
              type="tel"
              maxLength={32}
              value={v.hostPhone}
              onChange={(e) => set("hostPhone", e.target.value)}
              placeholder="+1 469 555 0101"
              className="h-11 text-base"
            />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Date" htmlFor="eventDate">
            <Input
              id="eventDate"
              type="date"
              required
              value={v.eventDate}
              onChange={(e) => set("eventDate", e.target.value)}
              className="h-11 text-base"
            />
          </Field>
          <Field label="Time" htmlFor="eventTime" hint='Printed as typed, e.g. "6:30 PM - 9 PM"'>
            <Input
              id="eventTime"
              maxLength={32}
              value={v.eventTime}
              onChange={(e) => set("eventTime", e.target.value)}
              placeholder="6:30 PM"
              className="h-11 text-base"
            />
          </Field>
          <Field label="Reply by" htmlFor="rsvpDeadline" hint="Optional. Closes replies after">
            <Input
              id="rsvpDeadline"
              type="date"
              value={v.rsvpDeadline}
              onChange={(e) => set("rsvpDeadline", e.target.value)}
              className="h-11 text-base"
            />
          </Field>
        </div>

        <Field label="Venue" htmlFor="venue">
          <Input
            id="venue"
            maxLength={255}
            value={v.venue}
            onChange={(e) => set("venue", e.target.value)}
            placeholder="Community Hall"
            className="h-11 text-base"
          />
        </Field>
        <Field label="Address" htmlFor="address">
          <Textarea
            id="address"
            rows={2}
            maxLength={2000}
            value={v.address}
            onChange={(e) => set("address", e.target.value)}
            className="text-base"
          />
        </Field>
        <Field label="Message" htmlFor="message">
          <Textarea
            id="message"
            rows={4}
            maxLength={4000}
            value={v.message}
            onChange={(e) => set("message", e.target.value)}
            placeholder="Join us for cake, games and a bounce house!"
            className="text-base"
          />
        </Field>

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Theme</legend>
          {THEME_GROUPS.map((g) => (
            <div key={g.label} className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                {g.festive && <Sparkles className="size-3.5" aria-hidden />}
                {g.label}
              </p>
              <div className="flex flex-wrap gap-2">
                {g.themes.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => set("theme", t)}
                    aria-pressed={v.theme === t}
                    className={cn(
                      "flex h-11 items-center gap-2 rounded-full border px-3 text-sm font-medium transition",
                      v.theme === t ? "border-foreground ring-2 ring-foreground/20" : "hover:bg-muted",
                    )}
                  >
                    <span
                      className="size-5 rounded-full border border-black/10"
                      style={{ background: PALETTES[t].swatch }}
                      aria-hidden
                    />
                    {PALETTES[t].label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </fieldset>

        <div className="space-y-2">
          <span className="text-sm font-medium">Photo</span>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              id="photo"
              onChange={(e) => pickPhoto(e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={photoBusy}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus /> {photoUrl ? "Replace photo" : "Add photo"}
            </Button>
            {photoUrl && (
              <Button type="button" variant="ghost" className="h-11" disabled={photoBusy} onClick={removePhoto}>
                <Trash2 /> Remove
              </Button>
            )}
            {photoBusy && <span className="text-sm text-muted-foreground">Uploading…</span>}
          </div>
        </div>

        <div className="space-y-3 rounded-lg border bg-background p-4">
          <Toggle
            id="allowMaybe"
            label='Let guests answer "maybe"'
            checked={v.allowMaybe}
            onChange={(c) => set("allowMaybe", c)}
          />
          <Toggle
            id="askHeadcount"
            label="Ask how many are coming"
            checked={v.askHeadcount}
            onChange={(c) => set("askHeadcount", c)}
          />
        </div>

        <div className="flex gap-2">
          <Button type="submit" className="h-11 px-5 text-base" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save changes" : "Create invitation"}
          </Button>
          {onDone && (
            <Button type="button" variant="ghost" className="h-11" onClick={onDone}>
              Cancel
            </Button>
          )}
        </div>
      </form>

      <aside className="lg:sticky lg:top-20 lg:self-start">
        <p className="mb-2 text-sm font-medium text-muted-foreground">Guest preview</p>
        <div className="overflow-hidden rounded-3xl border">
          <InviteCard invite={previewInvite} site={site} imageSrc={photoUrl} preview />
        </div>
      </aside>
    </div>
  );
}

const THEME_GROUPS = [
  { label: "Colors", festive: false, themes: THEMES.filter((t) => !PALETTES[t].effect) },
  { label: "Festive (animated)", festive: true, themes: THEMES.filter((t) => PALETTES[t].effect) },
];

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Toggle({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (c: boolean) => void;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <Label htmlFor={id} className="text-sm font-normal">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={(c) => onChange(Boolean(c))} />
    </div>
  );
}
