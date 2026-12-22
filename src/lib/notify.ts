import type { InviteRow, PublicRsvp } from "@/lib/invites";
import { sendWhatsApp } from "@/lib/whatsapp";

const LABEL = { yes: "yes", no: "no", maybe: "maybe" } as const;

/**
 * WhatsApp template body expected (4 positional params), e.g.
 *   "New reply for {{1}}: {{2}} said {{3}} ({{4}} guests)."
 */
export async function notifyHostOfReply(invite: InviteRow, rsvp: PublicRsvp): Promise<void> {
  if (!invite.hostPhone) return;
  const guests = String(rsvp.headcount);
  const note = rsvp.note ? `\n“${rsvp.note.slice(0, 300)}”` : "";
  const text = `New reply for "${invite.title}": ${rsvp.guestName} said ${LABEL[rsvp.response]}${
    rsvp.response === "no" ? "" : ` (${guests} coming)`
  }.${note}`;
  await sendWhatsApp(invite.hostPhone, text, [invite.title, rsvp.guestName, LABEL[rsvp.response], guests]);
}
