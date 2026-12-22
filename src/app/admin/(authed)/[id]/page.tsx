import { notFound } from "next/navigation";
import { InviteDetail } from "@/components/admin/invite-detail";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { ApiError, getAdminInvite } from "@/lib/invites";
import { siteInfo } from "@/lib/site";
import { UuidSchema } from "@/lib/validation";

export const metadata = { title: "Invitation" };

export default async function InviteAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UuidSchema.safeParse(id).success) notFound();
  try {
    const { invite, rsvps } = await getAdminInvite(db(), id, env().APP_TIMEZONE);
    return <InviteDetail invite={invite} rsvps={rsvps} site={siteInfo()} />;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}
