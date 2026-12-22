"use client";

import type { CSSProperties } from "react";
import { motion } from "motion/react";
import { CalendarDays, Clock, Globe, MapPin } from "lucide-react";
import { formatLongDate, parseIsoDate } from "@/lib/dates";
import type { PublicInvite } from "@/lib/invites";
import type { SiteInfo } from "@/lib/site";
import { PALETTES, type Palette } from "@/lib/themes";
import { AddToCalendar } from "@/components/invite/add-to-calendar";
import { Countdown } from "@/components/invite/countdown";
import { RsvpForm } from "@/components/invite/rsvp-form";
import { ThemeEffects } from "@/components/invite/theme-effects";

export type CardInvite = Omit<PublicInvite, "counts" | "slug"> & {
  slug: string | null;
  counts: PublicInvite["counts"] | null;
};

/**
 * The guest's card. Inline styles throughout: global admin CSS (p, label,
 * input rules) must not be able to repaint it.
 */
export function InviteCard({
  invite,
  site,
  imageSrc,
  preview = false,
}: {
  invite: CardInvite;
  site: SiteInfo;
  imageSrc: string | null;
  preview?: boolean;
}) {
  const p = PALETTES[invite.theme] ?? PALETTES.marigold;
  const dateLabel = parseIsoDate(invite.eventDate) ? formatLongDate(invite.eventDate) : invite.eventDate;
  const mapHref = invite.address || invite.venue
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        [invite.venue, invite.address].filter(Boolean).join(", "),
      )}`
    : null;

  const row: CSSProperties = { display: "flex", gap: 10, alignItems: "flex-start", marginTop: 10 };
  const icon = { color: p.accent, flexShrink: 0, marginTop: 2 } as const;

  return (
    <div
      style={{
        position: "relative",
        background: p.page,
        minHeight: preview ? undefined : "100dvh",
        padding: preview ? 0 : "24px 14px 40px",
        fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
        color: p.ink,
      }}
    >
      <motion.article
        initial={preview ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        style={{
          maxWidth: 480,
          margin: "0 auto",
          background: p.card,
          border: `1px solid ${p.border}`,
          borderRadius: 24,
          overflow: "hidden",
          boxShadow: "0 18px 50px -24px rgba(0,0,0,0.35)",
        }}
      >
        {imageSrc && (
          // Anchored to the top so a portrait keeps the face; capped tall enough
          // that square and landscape photos are never cropped.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc}
            alt=""
            style={{
              display: "block",
              width: "100%",
              height: "auto",
              maxHeight: 620,
              objectFit: "cover",
              objectPosition: "top",
            }}
          />
        )}

        <div style={{ padding: "26px 22px 22px" }}>
          {invite.hostName && (
            <p
              style={{
                margin: 0,
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: p.muted,
              }}
            >
              {invite.hostName} invites you
            </p>
          )}
          <h1
            style={{
              margin: "8px 0 6px",
              fontSize: 30,
              lineHeight: 1.15,
              fontWeight: 800,
              color: p.accent,
              wordBreak: "break-word",
            }}
          >
            {invite.title || "Your event title"}
          </h1>

          <div style={{ fontSize: 16, lineHeight: 1.45, color: p.ink }}>
            <div style={row}>
              <CalendarDays size={18} style={icon} aria-hidden />
              <span>{dateLabel}</span>
            </div>
            {invite.eventTime && (
              <div style={row}>
                <Clock size={18} style={icon} aria-hidden />
                <span>{invite.eventTime}</span>
              </div>
            )}
            {(invite.venue || invite.address) && (
              <div style={row}>
                <MapPin size={18} style={icon} aria-hidden />
                <span>
                  {invite.venue && <span style={{ display: "block", fontWeight: 600 }}>{invite.venue}</span>}
                  {invite.address && <span style={{ display: "block", color: p.muted }}>{invite.address}</span>}
                  {mapHref && !preview && (
                    <a
                      href={mapHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        minHeight: 44,
                        color: p.accent,
                        fontWeight: 600,
                        textDecoration: "underline",
                        textUnderlineOffset: 3,
                      }}
                    >
                      Open in Maps
                    </a>
                  )}
                </span>
              </div>
            )}
          </div>

          {!preview && <Countdown eventDate={invite.eventDate} eventTime={invite.eventTime} palette={p} />}
          {!preview && invite.slug && <AddToCalendar invite={invite} slug={invite.slug} palette={p} />}

          {invite.message && (
            <p style={{ margin: "20px 0 0", fontSize: 16, lineHeight: 1.6, whiteSpace: "pre-wrap", color: p.ink }}>
              {invite.message}
            </p>
          )}

          <div style={{ height: 1, background: p.border, margin: "24px 0 20px" }} />

          <RsvpForm
            slug={invite.slug}
            palette={p}
            allowMaybe={invite.allowMaybe}
            askHeadcount={invite.askHeadcount}
            closed={invite.status === "closed"}
            rsvpDeadline={invite.rsvpDeadline}
            preview={preview}
          />

          {invite.counts && invite.counts.replies > 0 && (
            <p style={{ margin: "20px 0 0", textAlign: "center", fontSize: 14, color: p.muted }}>
              {invite.counts.replies} {invite.counts.replies === 1 ? "reply" : "replies"} so far ·{" "}
              {invite.counts.attending} coming
            </p>
          )}
        </div>

        <Footer site={site} palette={p} />
      </motion.article>
      {p.effect && <ThemeEffects effect={p.effect} fixed={!preview} />}
    </div>
  );
}

function Footer({ site, palette: p }: { site: SiteInfo; palette: Palette }) {
  return (
    <footer
      style={{
        borderTop: `1px solid ${p.border}`,
        padding: "14px 18px 16px",
        textAlign: "center",
        color: p.muted,
        fontSize: 14,
      }}
    >
      <div style={{ fontWeight: 600 }}>{site.name}</div>
      {site.links.length > 0 && (
        <nav style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
          {site.links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                minHeight: 44,
                minWidth: 44,
                padding: "0 12px",
                color: p.muted,
                textDecoration: "none",
                fontWeight: 600,
              }}
            >
              <Globe size={16} aria-hidden />
              {l.label}
            </a>
          ))}
        </nav>
      )}
    </footer>
  );
}
