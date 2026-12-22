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

## How it works

- **Host:** `/admin` → *New invitation* → title, date, time, venue, message, theme, photo → **Create**. You get a link like `/i/k7mpq3xa9z`, with buttons for **Copy link** and **Share on WhatsApp**.
- **Guest:** opens the link → *I'll be there / Can't make it / Maybe* → name (and optional phone, headcount, note) → **Send my reply**. Their phone remembers the reply, so they can come back and **Change my reply**.
- **Host:** the detail page shows guests coming, yes / maybe / no counts, and the full guest list. From there you can close replies, hide the link, edit details (the link never changes), or delete replies.

## Configuration

Only two variables are required. See [`.env.example`](.env.example) for the full list.

| Variable | Required | What it does |
|---|---|---|
| `DATABASE_URL` | yes | Postgres URL. Vercel builds also accept `DATABASE_URL_UNPOOLED`, `POSTGRES_URL_NON_POOLING`, `POSTGRES_URL`, or `POSTGRES_PRISMA_URL`. Make sure the variable is available to the environment you are deploying. |
| `ADMIN_PASSWORD` | yes | Password for `/admin` (8+ chars). Changing it signs everyone out. |
| `SITE_NAME` | | Business name in the card footer. |
| `INSTAGRAM_URL`, `FACEBOOK_URL`, `WEBSITE_URL` | | Footer links. |
| `APP_TIMEZONE` | | e.g. `America/Chicago`. Decides when a reply-by date has passed. Default `UTC`. |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | | Turns on a WhatsApp ping to the host for the first 10 replies ([Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api)). |
| `WHATSAPP_TEMPLATE` | | An approved template with 4 body params (title, guest, answer, headcount). Without one, WhatsApp only delivers to hosts who messaged your number in the last 24 h. |
| `CRON_SECRET` | | Turns on the daily digest (`vercel.json` cron) that covers replies after the first 10. |

To change a variable on Vercel, go to Project → Settings → Environment Variables, then redeploy.

## Local development

```bash
npm install
cp .env.example .env          # point DATABASE_URL at a local Postgres
npm run db:migrate
npm run dev                   # http://localhost:3000/admin
```

To run the tests, point `TEST_DATABASE_URL` at a throwaway database (they truncate its tables) and run:

```bash
TEST_DATABASE_URL=postgresql://localhost:5432/yesly_test npm test
```

## Design notes

- **Stack:** Next.js 15 (App Router) on Postgres through Prisma 7, with Tailwind v4 and shadcn/ui. Servers keep no state, and admin sessions are a signed httpOnly cookie.
- **The link is the security model:** the slug is 10 random characters from `abcdefghjkmnpqrstuvwxyz23456789` (about 49 bits). Ambiguous characters like 0/O and 1/l are left out because links get read aloud. Drafts return 404, so they look the same as a mistyped link.
- **One open link, guarded three ways:**
  - Replies dedup on normalised name + phone.
  - The public write has a per-IP rate limit of 40 writes / 10 min, stored in Postgres so every serverless instance shares it.
  - A unique expression index on `(invitation_id, lower(guest_name), coalesce(guest_phone,''))` settles two taps that land in the same millisecond.
- **Counts are always computed from the replies:** they are never stored as counters. Headcount includes the guest, and a *no* always has headcount 0.
- **Photos live in the database** (bytea), resized in the browser to 1600 px before upload because Vercel caps request bodies at 4.5 MB. The photo is served with an `ETag` (md5 computed in Postgres) and `Cache-Control: no-cache`. A swapped photo shows up right away at the same URL, and an unchanged one costs an empty 304.
- **Countdown:** the time field is free text, so the countdown reads the time with a regex that handles `6: 30 PM`, `7:15 p.m.`, `18:30`, `6:30 PM - 9 PM`, and text in other scripts. It refuses a bare `6:30`, because without AM/PM it could be morning or evening. The countdown is recomputed from the clock every second.
- **Guest card styling:** the card uses inline styles so admin CSS can't leak into it. Every theme passes WCAG AA contrast, and `tests/themes.test.ts` checks it.

## License

MIT
