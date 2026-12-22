"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, Minus, Plus } from "lucide-react";
import { MAX_HEADCOUNT, type RsvpResponse } from "@/lib/constants";
import { formatShortDate } from "@/lib/dates";
import type { PublicRsvp } from "@/lib/invites";
import type { Palette } from "@/lib/themes";

const storageKey = (slug: string) => `yesly:rsvp:${slug}`;

const CHOICES: { value: RsvpResponse; label: string }[] = [
  { value: "yes", label: "I'll be there" },
  { value: "no", label: "Can't make it" },
  { value: "maybe", label: "Maybe" },
];

const THANKS: Record<RsvpResponse, string> = {
  yes: "Wonderful — see you there!",
  maybe: "Thanks! Let the host know when you're sure.",
  no: "Thanks for letting us know. You'll be missed!",
};

export function RsvpForm({
  slug,
  palette: p,
  allowMaybe,
  askHeadcount,
  closed,
  rsvpDeadline,
  preview,
}: {
  slug: string | null;
  palette: Palette;
  allowMaybe: boolean;
  askHeadcount: boolean;
  closed: boolean;
  rsvpDeadline: string | null;
  preview: boolean;
}) {
  const router = useRouter();
  const [response, setResponse] = useState<RsvpResponse | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [headcount, setHeadcount] = useState(1);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState<PublicRsvp | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Generated once per first reply so a retry of the same request updates its own row.
  const pendingToken = useRef<string | null>(null);

  // Restore a previous reply from this phone (token per slug in localStorage).
  useEffect(() => {
    if (!slug || preview) return;
    const token = window.localStorage.getItem(storageKey(slug));
    if (!token) return;
    let cancelled = false;
    fetch(`/api/invites/${slug}/rsvp/${token}`)
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 404) {
          window.localStorage.removeItem(storageKey(slug)); // host deleted it
          return;
        }
        if (res.ok) setSaved((await res.json()) as PublicRsvp);
      })
      .catch(() => undefined); // offline: just show the empty form
    return () => {
      cancelled = true;
    };
  }, [slug, preview]);

  function startEdit() {
    if (!saved) return;
    setResponse(saved.response);
    setName(saved.guestName);
    setPhone(saved.guestPhone ?? "");
    setHeadcount(Math.max(1, saved.headcount));
    setNote(saved.note ?? "");
    setEditing(true);
    setError(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (preview || !slug) return;
    if (!response) return setError("Choose an answer first");
    if (!name.trim()) return setError("Please tell us your name");
    setBusy(true);
    setError(null);
    const isEdit = editing && !!saved;
    if (!isEdit && !pendingToken.current && typeof crypto.randomUUID === "function") {
      pendingToken.current = crypto.randomUUID();
    }
    const body = JSON.stringify({
      ...(isEdit ? {} : { editToken: pendingToken.current }),
      guestName: name,
      guestPhone: phone || null,
      response,
      headcount: askHeadcount && response !== "no" ? headcount : null,
      note: note || null,
    });
    try {
      // Remember the token before sending: if the response is lost, the next
      // visit restores the reply it belongs to.
      if (!isEdit && pendingToken.current) window.localStorage.setItem(storageKey(slug), pendingToken.current);
      const url = editing && saved ? `/api/invites/${slug}/rsvp/${saved.editToken}` : `/api/invites/${slug}/rsvp`;
      const res = await fetch(url, {
        method: editing && saved ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      const data = (await res.json().catch(() => ({}))) as Partial<PublicRsvp> & { error?: string };
      if (!res.ok) {
        if (!isEdit) window.localStorage.removeItem(storageKey(slug));
        setError(data.error ?? "Could not send your reply. Please try again.");
        return;
      }
      window.localStorage.setItem(storageKey(slug), data.editToken!);
      setSaved(data as PublicRsvp);
      setEditing(false);
      router.refresh(); // update the reply tally
    } catch {
      setError("No connection. Check your signal and try again.");
    } finally {
      setBusy(false);
    }
  }

  const choices = CHOICES.filter((c) => allowMaybe || c.value !== "maybe");
  const showForm = !saved || editing;

  const inputStyle: CSSProperties = {
    width: "100%",
    minHeight: 48,
    fontSize: 16, // < 16px makes iOS Safari zoom on focus
    padding: "10px 14px",
    borderRadius: 12,
    border: `1px solid ${p.border}`,
    background: p.card,
    color: p.ink,
    boxShadow: "none",
    outline: "none",
    boxSizing: "border-box",
    fontFamily: "inherit",
  };
  const labelStyle: CSSProperties = {
    display: "block",
    fontSize: 14,
    fontWeight: 600,
    margin: "14px 0 6px",
    color: p.ink,
  };

  if (closed && !saved) {
    return (
      <div style={{ textAlign: "center", padding: "6px 0", color: p.ink }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: p.accent }}>Replies are closed</h2>
        <p style={{ margin: "6px 0 0", fontSize: 15, color: p.muted }}>
          The host is no longer taking replies for this event.
        </p>
      </div>
    );
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {showForm ? (
        <motion.form
          key="form"
          onSubmit={submit}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          noValidate
        >
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, textAlign: "center", color: p.accent }}>
            {editing ? "Change your reply" : "Will you be joining?"}
          </h2>
          {rsvpDeadline && !editing && (
            <p style={{ margin: "4px 0 0", fontSize: 14, textAlign: "center", color: p.muted }}>
              Please reply by {formatShortDate(rsvpDeadline)}
            </p>
          )}

          <div
            role="radiogroup"
            aria-label="Your answer"
            style={{ display: "grid", gridTemplateColumns: `repeat(${choices.length}, 1fr)`, gap: 8, marginTop: 14 }}
          >
            {choices.map((c) => {
              const on = response === c.value;
              return (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setResponse(c.value)}
                  style={{
                    minHeight: 56,
                    padding: "8px 6px",
                    borderRadius: 14,
                    border: `2px solid ${on ? p.button : p.border}`,
                    background: on ? p.button : p.chip,
                    color: on ? p.buttonInk : p.chipInk,
                    fontSize: 15,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontFamily: "inherit",
                    lineHeight: 1.2,
                  }}
                >
                  {c.label}
                </button>
              );
            })}
          </div>

          <label style={labelStyle} htmlFor="guest-name">
            Your name
          </label>
          <input
            id="guest-name"
            required
            autoComplete="name"
            maxLength={255}
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={inputStyle}
          />

          <label style={labelStyle} htmlFor="guest-phone">
            Phone <span style={{ fontWeight: 400, color: p.muted }}>(optional)</span>
          </label>
          <input
            id="guest-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={32}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            style={inputStyle}
          />

          {askHeadcount && response !== "no" && (
            <>
              <span style={labelStyle} id="headcount-label">
                How many are coming, including you?
              </span>
              <div
                role="group"
                aria-labelledby="headcount-label"
                style={{ display: "flex", alignItems: "center", gap: 12 }}
              >
                <StepButton
                  palette={p}
                  label="One fewer"
                  disabled={headcount <= 1}
                  onClick={() => setHeadcount((n) => Math.max(1, n - 1))}
                >
                  <Minus size={20} />
                </StepButton>
                <output
                  aria-live="polite"
                  style={{
                    minWidth: 40,
                    textAlign: "center",
                    fontSize: 22,
                    fontWeight: 700,
                    fontVariantNumeric: "tabular-nums",
                    color: p.ink,
                  }}
                >
                  {headcount}
                </output>
                <StepButton
                  palette={p}
                  label="One more"
                  disabled={headcount >= MAX_HEADCOUNT}
                  onClick={() => setHeadcount((n) => Math.min(MAX_HEADCOUNT, n + 1))}
                >
                  <Plus size={20} />
                </StepButton>
              </div>
            </>
          )}

          <label style={labelStyle} htmlFor="guest-note">
            Note for the host <span style={{ fontWeight: 400, color: p.muted }}>(optional)</span>
          </label>
          <textarea
            id="guest-note"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{ ...inputStyle, minHeight: 88, resize: "vertical" }}
          />

          {error && (
            <p role="alert" style={{ margin: "12px 0 0", fontSize: 15, fontWeight: 600, color: p.accent }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || preview}
            style={{
              width: "100%",
              minHeight: 52,
              marginTop: 18,
              borderRadius: 14,
              border: "none",
              background: p.button,
              color: p.buttonInk,
              fontSize: 17,
              fontWeight: 700,
              cursor: busy ? "wait" : "pointer",
              opacity: busy ? 0.75 : 1,
              fontFamily: "inherit",
            }}
          >
            {busy ? "Sending…" : editing ? "Save my reply" : "Send my reply"}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => setEditing(false)}
              style={{
                width: "100%",
                minHeight: 48,
                marginTop: 8,
                background: "transparent",
                border: "none",
                color: p.muted,
                fontSize: 15,
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Cancel
            </button>
          )}
        </motion.form>
      ) : (
        <motion.div
          key="thanks"
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          style={{ textAlign: "center" }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              margin: "0 auto 10px",
              borderRadius: "50%",
              background: p.button,
              color: p.buttonInk,
              display: "grid",
              placeItems: "center",
            }}
          >
            <Check size={28} aria-hidden />
          </div>
          <h2 style={{ margin: 0, fontSize: 21, fontWeight: 700, color: p.accent }}>
            Thanks, {saved!.guestName.split(" ")[0]}!
          </h2>
          <p style={{ margin: "6px 0 0", fontSize: 16, color: p.ink }}>{THANKS[saved!.response]}</p>
          {saved!.response !== "no" && askHeadcount && (
            <p style={{ margin: "4px 0 0", fontSize: 15, color: p.muted }}>
              {saved!.headcount} {saved!.headcount === 1 ? "person" : "people"} in your party
            </p>
          )}
          {!closed && (
            <button
              type="button"
              onClick={startEdit}
              style={{
                minHeight: 48,
                marginTop: 14,
                padding: "0 20px",
                borderRadius: 12,
                border: `1px solid ${p.border}`,
                background: p.chip,
                color: p.chipInk,
                fontSize: 15,
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Change my reply
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function StepButton({
  palette: p,
  label,
  disabled,
  onClick,
  children,
}: {
  palette: Palette;
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{
        width: 48,
        height: 48,
        borderRadius: 12,
        border: `1px solid ${p.border}`,
        background: p.chip,
        color: p.chipInk,
        display: "grid",
        placeItems: "center",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1,
      }}
    >
      {children}
    </button>
  );
}
