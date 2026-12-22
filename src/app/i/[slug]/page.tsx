import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { InviteCard } from "@/components/invite/invite-card";
import { db } from "@/lib/db";
import { formatLongDate } from "@/lib/dates";
import { env } from "@/lib/env";
import { ApiError, getPublicInvite } from "@/lib/invites";
import { siteInfo } from "@/lib/site";
import { isValidSlug } from "@/lib/slug";
import { PALETTES } from "@/lib/themes";

export const dynamic = "force-dynamic"; // tallies and status must be fresh

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string) => {
  if (!isValidSlug(slug)) return null;
  try {
    return await getPublicInvite(db(), slug, env().APP_TIMEZONE);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const inv = await load((await params).slug);
  if (!inv) return { title: "Invitation not found", robots: { index: false } };
  const when = [formatLongDate(inv.eventDate), inv.eventTime].filter(Boolean).join(" · ");
  const description = [when, inv.venue].filter(Boolean).join(" — ");
  const title = inv.hostName ? `${inv.hostName} invites you: ${inv.title}` : inv.title;
  return {
    title,
    description,
    robots: { index: false, follow: false }, // the link is the access control
    openGraph: {
      title,
      description,
      type: "website",
      // WhatsApp renders this as the link preview.
      images: inv.hasImage ? [{ url: `/api/invites/${inv.slug}/image` }] : undefined,
    },
  };
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const inv = await load((await params).slug);
  return { themeColor: PALETTES[inv?.theme ?? "marigold"].page };
}

export default async function InvitePage({ params }: Props) {
  const inv = await load((await params).slug);
  if (!inv) notFound();
  return (
    <InviteCard
      invite={inv}
      site={siteInfo()}
      imageSrc={inv.hasImage ? `/api/invites/${inv.slug}/image` : null}
    />
  );
}
