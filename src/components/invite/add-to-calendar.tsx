"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { CalendarPlus } from "lucide-react";
import { todayIso } from "@/lib/dates";
import { buildIcs, googleCalendarUrl, type CalendarInput } from "@/lib/calendar";
import type { Palette } from "@/lib/themes";

/** Google Calendar link plus a .ics download (Apple Calendar, Outlook). Hidden once the day has passed. */
export function AddToCalendar({ invite, slug, palette: p }: { invite: CalendarInput; slug: string; palette: Palette }) {
  const [upcoming, setUpcoming] = useState(false);
  // After mount so the server HTML and the first client render match.
  useEffect(() => setUpcoming(invite.eventDate >= todayIso()), [invite.eventDate]);
  if (!upcoming) return null;

  const pageUrl = () => `${window.location.origin}/i/${slug}`;

  function openGoogle() {
    const href = googleCalendarUrl(invite, pageUrl());
    if (href) window.open(href, "_blank", "noopener,noreferrer");
  }

  function downloadIcs() {
    const ics = buildIcs(invite, `${slug}@yesly`, pageUrl());
    if (!ics) return;
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "invitation.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const btn: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    padding: "0 14px",
    borderRadius: 12,
    border: `1px solid ${p.border}`,
    background: p.chip,
    color: p.chipInk,
    fontSize: 15,
    fontWeight: 600,
    cursor: "pointer",
  };

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
      <button type="button" onClick={openGoogle} style={btn}>
        <CalendarPlus size={16} aria-hidden /> Google Calendar
      </button>
      <button type="button" onClick={downloadIcs} style={btn}>
        <CalendarPlus size={16} aria-hidden /> Apple / Outlook
      </button>
    </div>
  );
}
