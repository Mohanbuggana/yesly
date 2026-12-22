import { env } from "@/lib/env";

export type SiteLink = { label: "Instagram" | "Facebook" | "Website"; href: string };
export type SiteInfo = { name: string; links: SiteLink[] };

export function siteInfo(): SiteInfo {
  const e = env();
  const links: SiteLink[] = [];
  if (e.INSTAGRAM_URL) links.push({ label: "Instagram", href: e.INSTAGRAM_URL });
  if (e.FACEBOOK_URL) links.push({ label: "Facebook", href: e.FACEBOOK_URL });
  if (e.WEBSITE_URL) links.push({ label: "Website", href: e.WEBSITE_URL });
  return { name: e.SITE_NAME, links };
}
