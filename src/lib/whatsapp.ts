import { env, whatsappEnabled } from "@/lib/env";
import { toWhatsAppNumber } from "@/lib/phone";

/** Template params may not contain newlines, tabs or 4+ spaces in a row, and may not be empty. */
export function cleanTemplateParam(t: string): string {
  const v = t.replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, 1000);
  return v || "-";
}

/**
 * WhatsApp Cloud API: POST https://graph.facebook.com/{version}/{phone-number-id}/messages
 * Free-form text only reaches a user inside the 24h customer-service window,
 * so production setups should set WHATSAPP_TEMPLATE to an approved template
 * whose body takes positional params. Never throws: a failed ping must not
 * cost the guest their reply.
 */
export async function sendWhatsApp(toRaw: string | null, text: string, templateParams: string[]): Promise<void> {
  try {
    if (!whatsappEnabled()) return;
    const e = env();
    const to = toWhatsAppNumber(toRaw, e.DEFAULT_COUNTRY_CODE);
    if (!to) return;

    const body = e.WHATSAPP_TEMPLATE
      ? {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "template",
          template: {
            name: e.WHATSAPP_TEMPLATE,
            language: { code: e.WHATSAPP_TEMPLATE_LANG },
            components: [
              { type: "body", parameters: templateParams.map((t) => ({ type: "text", text: cleanTemplateParam(t) })) },
            ],
          },
        }
      : { messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { body: text } };

    const res = await fetch(
      `https://graph.facebook.com/${e.WHATSAPP_API_VERSION}/${e.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${e.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) {
      console.error(`[yesly] whatsapp send failed ${res.status}: ${(await res.text()).slice(0, 500)}`);
    }
  } catch (err) {
    console.error("[yesly] whatsapp send error", err);
  }
}
