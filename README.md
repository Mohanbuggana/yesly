# Yesly

Event invitations with **yes / no / maybe** RSVP. Make an invitation, get one link, post it in a WhatsApp group. Guests open it without signing up or installing anything, answer in two taps, and you watch the replies come in.

It does RSVP only. There is no card designer.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvamshisonnathi%2Fyesly&project-name=yesly&repository-name=yesly&env=ADMIN_PASSWORD&envDescription=Password%20for%20the%20admin%20panel%20at%20%2Fadmin%20%288%2B%20characters%29&envLink=https%3A%2F%2Fgithub.com%2Fvamshisonnathi%2Fyesly%23configuration&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D)

<sub>Tip: <b>Cmd-click</b> (Mac) or <b>Ctrl-click</b> (Windows/Linux) the button to open Vercel in a new tab and keep this page open.</sub>

## Deploy in 3 clicks (free)

1. Click **Deploy with Vercel** above and sign in with GitHub. Vercel copies this repo into your account.
2. On the **Neon Postgres** step, click **Create**. That's your database, on Neon's free tier. Vercel adds the connection string for you.
3. Type an **ADMIN_PASSWORD** and click **Deploy**.

The build creates the tables on its own (`prisma migrate deploy`). When it finishes, open `https://<your-project>.vercel.app/admin`, sign in, and make your first invitation.

> **Vercel asks "Import Git Repository" after you sign in?** That's Vercel's sign-in flow forgetting where you came from, usually the first time you create an account. Come back to this page and click **Deploy with Vercel** again. Now that you're signed in, it goes straight to the yesly setup.

> Forking? Replace `vamshisonnathi/yesly` in the button link above with your own repo.

### Or self-host with Docker (one command)

```bash
git clone https://github.com/vamshisonnathi/yesly && cd yesly
ADMIN_PASSWORD=choose-a-password docker compose up -d
```

Then open http://localhost:3000/admin. Postgres runs in the same compose file, and migrations run when the container starts.

## Features

- **Invitations:** title, date, time, venue, address, message, host name and phone, optional photo. Status is *draft* (hidden), *live* or *closed*. A live invitation closes by itself after its reply-by date.
- **15 themes:** Marigold, Rose, Indigo, Emerald, Midnight, Cream, plus festive ones with animated effects (Christmas, Diwali, Holiday, Birthday, Wedding, Halloween, Holi, Pooja, Aarti). All meet WCAG AA contrast.
- **Replies:** yes / no / maybe (maybe can be turned off), optional headcount and note. Guests can change their reply later from the same phone.
- **Guest card:** event countdown, **Add to calendar** (Google Calendar link and a `.ics` file for Apple and Outlook), an "Open in Maps" link, a WhatsApp/social share preview with the photo, footer links to your Instagram, Facebook and website.
- **Host dashboard:** live counts, guests coming, full guest list, close or hide an invitation, edit details (the link never changes), delete replies, replace or remove the photo.
- **WhatsApp alerts (optional):** a ping to the host for each of the first 10 replies, then a daily digest.
- **Deploy anywhere:** one-click Vercel with Neon, or Docker Compose with its own Postgres.

## How it works

- **Host:** `/admin` → *New invitation* → title, date, time, venue, message, theme, photo → **Create**. You get a link like `/i/k7mpq3xa9z`, with buttons for **Copy link** and **Share on WhatsApp**.
- **Guest:** opens the link → *I'll be there / Can't make it / Maybe* → name (and optional phone, headcount, note) → **Send my reply**. Their phone remembers the reply, so they can come back and **Change my reply**.
- **Host:** the detail page shows guests coming, yes / maybe / no counts, and the full guest list. From there you can close replies, hide the link, edit details (the link never changes), or delete replies.

## Configuration

Only two variables are required, and `AUTH_SECRET` is recommended. See [`.env.example`](.env.example) for the full list.

| Variable | Required | What it does |
|---|---|---|
| `DATABASE_URL` | yes | Postgres URL. Vercel builds also accept `DATABASE_URL_UNPOOLED`, `POSTGRES_URL_NON_POOLING`, `POSTGRES_URL`, or `POSTGRES_PRISMA_URL`. Make sure the variable is available to the environment you are deploying. |
| `ADMIN_PASSWORD` | yes | Password for `/admin` (8+ chars). Changing it signs everyone out. |
| `SITE_NAME` | | Business name in the card footer. |
| `INSTAGRAM_URL`, `FACEBOOK_URL`, `WEBSITE_URL` | | Footer links. |
| `APP_TIMEZONE` | | e.g. `America/Chicago`. Decides when a reply-by date has passed. Default `UTC`. |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | | Turns on a WhatsApp ping to the host for the first 10 replies ([Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api)). |
| `DEFAULT_COUNTRY_CODE` | | Country code added to host phone numbers entered without one. Default `1`. |
| `WHATSAPP_TEMPLATE` | | An approved template with 4 body params (title, guest, answer, headcount). Without one, WhatsApp only delivers to hosts who messaged your number in the last 24 h. |
| `AUTH_SECRET` | recommended | 32+ random characters (`openssl rand -base64 32`) that sign admin sessions. Without it, the key is derived from `ADMIN_PASSWORD`. Changing it signs everyone out. |
| `TRUSTED_PROXY_HOPS` | | Self-hosting only. How many reverse proxies sit in front of the app (default `1`). Rate limits use the client IP that many entries from the right of `x-forwarded-for`. Vercel needs nothing. |
| `CRON_SECRET` | | Turns on the daily digest (`vercel.json` cron) that covers replies after the first 10. |

To change a variable on Vercel, go to Project → Settings → Environment Variables, then redeploy.

## Local development

```bash
npm install
cp .env.example .env          # point DATABASE_URL at a local Postgres
npm run db:migrate
npm run dev                   # http://localhost:3000/admin
```

The tests need a running Postgres. Point `TEST_DATABASE_URL` at a throwaway database (the tests truncate its tables), apply the migrations to it, then run:

```bash
export TEST_DATABASE_URL=postgresql://localhost:5432/yesly_test
DATABASE_URL=$TEST_DATABASE_URL npm run db:migrate
npm test
```

GitHub Actions runs lint, typecheck, migrations, the tests and `npm audit` on every push and pull request (`.github/workflows/ci.yml`).

## Design notes

- **Stack:** Next.js 15 (App Router) on Postgres through Prisma 7, with Tailwind v4 and shadcn/ui. Servers keep no state, and admin sessions are a signed httpOnly cookie.
- **The link is the security model:** the slug is 10 random characters from `abcdefghjkmnpqrstuvwxyz23456789` (about 49 bits). Ambiguous characters like 0/O and 1/l are left out because links get read aloud. Drafts return 404, so they look the same as a mistyped link.
- **One open link, guarded three ways:**
  - Replies dedup on normalised name + phone.
  - The public write has a per-IP rate limit of 40 writes / 10 min, stored in Postgres so every serverless instance shares it.
  - A second reply under an existing guest's name is refused (409) unless it carries that reply's edit token, so nobody can read or overwrite another guest's reply by typing their name.
  - A unique expression index on `(invitation_id, lower(guest_name), coalesce(guest_phone,''))` settles two taps that land in the same millisecond.
- **Admin login:** wrong passwords (cookie login and `Authorization: Bearer` alike) are capped at 10 per IP and 100 in total per 10 minutes. Correct passwords are never throttled. Sessions last 7 days.
- **Input checks:** the reply-by date must be on or before the event date, and a host phone needs 7 to 15 digits. Postgres `CHECK` constraints also limit `status` and `response` to known values and keep `headcount` at 0 or more.
- **Security headers:** every response sends `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS and a minimal CSP that blocks framing, plugins and `<base>` changes. It is not a script CSP, because Next injects inline scripts.
- **Client IP for rate limits:** on Vercel it comes from the platform. Elsewhere it is the `x-forwarded-for` entry `TRUSTED_PROXY_HOPS` from the right. With no proxy at all, a client can spoof the header, which only weakens the per-IP spam limit. The failed-login cap also has a global counter, so it holds either way.
- **WhatsApp and the daily digest:** a failed send never fails the guest's reply. Template parameters are cleaned (no newlines, tabs or empty values) because WhatsApp rejects them. The daily cron (`/api/cron/digest`, needs `CRON_SECRET`) sends in small batches and also deletes old rate-limit counters.
- **Container:** the Docker image contains only production dependencies and runs as the unprivileged `node` user. Migrations run at start; Prisma takes a database lock, so several replicas starting together is safe.
- **Counts are always computed from the replies:** they are never stored as counters. Headcount includes the guest, and a *no* always has headcount 0.
- **Photos live in the database** (bytea), resized in the browser to 1600 px before upload because Vercel caps request bodies at 4.5 MB. The photo is served with an `ETag` (md5 computed in Postgres) and `Cache-Control: no-cache`. A swapped photo shows up right away at the same URL, and an unchanged one costs an empty 304.
- **Add to calendar:** built in the browser, no server call. If the time field is readable (`6:30 PM`) the event is 2 hours long in the guest's local time. If not (empty, `6:30` without AM/PM, "Evening"), it becomes an all-day event instead of a guess. The button disappears once the event day has passed.
- **Countdown:** the time field is free text, so the countdown reads the time with a regex that handles `6: 30 PM`, `7:15 p.m.`, `18:30`, `6:30 PM - 9 PM`, and text in other scripts. It refuses a bare `6:30`, because without AM/PM it could be morning or evening. The countdown is recomputed from the clock every second.
- **Guest card styling:** the card uses inline styles so admin CSS can't leak into it. Every theme passes WCAG AA contrast, and `tests/themes.test.ts` checks it.

## Contributing

`main` is protected: changes arrive by pull request, need one approval from a code owner (`.github/CODEOWNERS`) and a passing `test` check. Repository admins can push directly. To recreate the rule on a fork or new repo, import `.github/rulesets/protect-main.json` under Settings → Rules → Rulesets → New ruleset → Import a ruleset.

## Known limits

- Photos are stored in Postgres, so each load queries the database. This is fine for a few hundred invitations. Moving to object storage (for example Vercel Blob) is a planned later step.
- Locking out failed logins means someone who fails 100 times in 10 minutes blocks password logins for the rest of that window. Existing admin sessions are unaffected.
- A guest who clears their browser data and replies again under the same name gets a "reply already exists" message, and can ask the host to delete the old reply.

## License

MIT
