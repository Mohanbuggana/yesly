"use client";

import { Fragment, useEffect, useState } from "react";
import { countdownState, formatRemaining } from "@/lib/event-time";
import type { Palette } from "@/lib/themes";

/**
 * Recomputed from the wall clock on every tick (never decremented), so a
 * throttled background tab comes back correct. The interval only runs while
 * a seconds-level countdown is on screen.
 */
export function Countdown({
  eventDate,
  eventTime,
  palette,
}: {
  eventDate: string;
  eventTime: string | null;
  palette: Palette;
}) {
  const [now, setNow] = useState<Date | null>(null); // null on the server: no hydration mismatch

  useEffect(() => setNow(new Date()), []);

  const state = now ? countdownState(eventDate, eventTime, now) : null;
  const ticking = state?.kind === "ticking";

  useEffect(() => {
    if (!ticking) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    const onVisible = () => document.visibilityState === "visible" && setNow(new Date());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ticking]);

  if (!state || !now) return null;

  const text =
    state.kind === "ticking"
      ? formatRemaining(state.target - now.getTime())
      : state.kind === "now"
        ? "Happening now"
        : state.label;

  return (
    <div
      style={{
        margin: "20px 0 4px",
        padding: "14px 16px",
        borderRadius: 14,
        background: palette.chip,
        color: palette.chipInk,
        textAlign: "center",
      }}
    >
      {state.kind === "ticking" && (
        <div style={{ fontSize: 12, letterSpacing: "0.14em", fontWeight: 600, color: palette.chipInk }}>
          TIME LEFT
        </div>
      )}
      <div
        aria-live="off"
        style={{
          fontSize: 20,
          fontWeight: 700,
          fontVariantNumeric: "tabular-nums",
          marginTop: state.kind === "ticking" ? 4 : 0,
        }}
      >
        {/* Each unit is unbreakable so a narrow phone wraps between units, never inside one. */}
        {text.split(/ (?=\d)/).map((unit, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span style={{ whiteSpace: "nowrap" }}>{unit}</span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
