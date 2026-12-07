# ZukaEvents

Digital event invitations and offline-first guest check-in for the Tanzanian
market. Full product brief and phase plan live in the project's founding
conversation; every `>>> DECISION` checkpoint answered so far is recorded in
[`DECISIONS.md`](./DECISIONS.md) — treat that file as project memory.

**Status:** Phases 1-4 complete (SMS via HudumaSMS confirmed working
end-to-end; WhatsApp built, pending Meta Business Verification). Access
control rearchitected 2026-10-10 into admin/customer/scanner roles — see
"Access control & roles" below. Phase 5 (QR check-in scanning UI) not yet
built.

## Stack

- Next.js (App Router) + TypeScript, deployed on Vercel
- Supabase — Postgres, Auth, Storage, Realtime, Row Level Security
- Tailwind for styling
- HudumaSMS for SMS (sender ID `ZUKAEVENTS`; replaced NextSMS on
  2026-10-10 — see decision 5.1's entry in `DECISIONS.md`), called
  directly and synchronously from the Next.js server action — no job
  queue, no third-party job-queue vendor (see "Delivery (Phase 4)" below)
- WhatsApp via Meta's Cloud API directly (no BSP) — decision 5.2's
  2026-09-29 addition, same synchronous-send shape as HudumaSMS (see
  "WhatsApp (Meta Cloud API)" below)
- Google Sheets (one-way mirror, service account) — Phase 6
- Sentry for error tracking — Phase 7

## Local setup

```bash
npm install
cp .env.example .env   # fill in the values below
```

Then, once you have a Supabase project (see below), apply the migrations in
`supabase/migrations/` in order via the Supabase CLI or SQL editor. There's
no self-service signup (see "Access control & roles" below) — add yourself
as a user directly in the Supabase dashboard (Authentication → Users → Add
user, with a password so you can log in immediately), then run the seed
script, which creates a 'customer' profile and demo event for that email:

```bash
npm run dev
npm run seed:demo -- you@example.com
```

## Connections checklist

For each phase, only get the credentials that phase actually needs — don't
front-load all of them. What's marked "needed now" below is for Phase 1.

| Credential | Where to get it | Needed now? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase dashboard → your project → Project Settings → API | **Yes** |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page, "service_role" secret — server-only, never expose client-side | **Yes** |
| `SUPABASE_DB_URL` | Project Settings → Database → Connection string | **Yes**, to apply migrations |
| Vercel project + env vars per environment | vercel.com → New Project, import this repo | Not yet — local dev is enough for Phase 1 |
| HudumaSMS account, API key, sender ID `ZUKAEVENTS` | huduma.cloud dashboard → Developer → API Keys tab. Sender was `Active` immediately, no approval wait. The key goes into `HUDUMASMS_API_KEY` in `.env`/Vercel, same as any other credential — see "Delivery (Phase 4)" below | **Yes**, for Phase 4 |
| Meta system-user access token, WhatsApp Phone Number ID, approved message template | business.facebook.com → your Business Manager. See "WhatsApp (Meta Cloud API)" below for the exact steps and template text | Optional — only if you want WhatsApp sending, added 2026-09-29 |
| Google Cloud service account JSON + Sheets API enabled | console.cloud.google.com — share your sheet with the service account's email as Editor | Phase 6 |
| Sentry DSN | sentry.io → new project | Phase 7 |
| Mobile money credentials | Not applicable — deferred out of v1 (decision 5.5) | — |

I will never invent any of the above. If a value is missing when a phase
needs it, I'll stop and tell you exactly what to get and where.

## Database

Schema and RLS policies live in `supabase/migrations/`, applied in order:

- `0001_init.sql` — all Phase 1 tables (see `DECISIONS.md` and the Phase 1
  proposal for the two deviations from the original brief's table list:
  `check_ins.event_id`, and the new `scanner_codes`/`scanner_sessions`
  tables implementing decision 5.7).
- `0002_rls.sql` — Row Level Security for every table, scoped to the
  authenticated organiser's own organisation.
- `0003_public_invite_access.sql` — seeds the 5 fixed themes (decision
  5.6), and adds `get_invite(token)` / `submit_rsvp(token, status)`, the
  two `SECURITY DEFINER` functions the public `/i/[token]` guest invite
  page uses instead of a direct (and much more exposed) anon `SELECT`
  policy on `guests`. **Apply this before re-running either seed
  script** — both now look up a real theme by name rather than creating
  a placeholder.
- `0004_send_jobs_pg_cron.sql` / `0005_drop_send_jobs_pg_cron.sql` — an
  abandoned delivery architecture (`send_jobs` queue + `pg_cron`/`pg_net`)
  and its teardown; see "Delivery (Phase 4)" below. Skip `0004` entirely
  on a fresh project — go straight from `0003` to `0006`. Only apply
  `0005` if `0004` was applied previously.
- `0006_hudumasms_provider.sql` — adds `'hudumasms'` to
  `delivery_events.provider`'s allowed values (decision 5.1's 2026-10-10
  provider swap). Every project needs this one, fresh or not — sending
  itself needs no migration beyond it, just `HUDUMASMS_API_KEY`.
- `0007_roles_and_access.sql` — the admin/customer/scanner access-control
  rearchitecture (decision 5.8). Adds `profiles` and `event_assignments`,
  repurposes `organisations` from an access boundary into an admin-managed
  client directory, and rewrites RLS so access to an event comes from an
  `event_assignments` row instead of org ownership. **Every project needs
  this one too** — see "Access control & roles" below, including how to
  create your first admin account (nothing in the UI can do it; this one
  bootstrap step is a direct SQL Editor insert).

`lib/types/database.ts` is a **hand-written** TypeScript type matching
these migrations, used to type the Supabase clients until a real project
exists to introspect. Once you have a Supabase project running these
migrations, regenerate it for real with:

```bash
supabase gen types typescript --db-url "$SUPABASE_DB_URL" > lib/types/database.ts
```

and replace this hand-written version — don't hand-maintain both.

## Custom invitation card image

Added 2026-12-02: a customer (or admin) can upload their own image per
event to use as the guest invite card, instead of relying solely on the
fixed theme catalog (decision 5.6). This lives alongside the theme
system, not instead of it — theme colors still style the rest of the
invite page (event details, RSVP, entry pass sections); only the header
"card" area swaps to the uploaded image when one is set.

- **Upload**: the "Invitation card image" field on an event's edit form
  (`app/dashboard/events/[eventId]/edit/edit-event-form.tsx`, shared by
  `/dashboard` and `/admin`). JPEG/PNG/WebP, 5MB max
  (`lib/event-card-image.ts`), uploaded via `updateEvent` in
  `app/dashboard/events/actions.ts` directly through the signed-in
  user's own RLS-scoped client, not the service-role client.
- **Storage**: a **private** Supabase Storage bucket, `event-cards`
  (`supabase/migrations/0012_event_card_image.sql`). One object per
  event at `<event_id>/card` (no extension — a new upload always
  overwrites it, so switching file types never leaves a stale orphan
  behind). RLS on `storage.objects` reuses `auth_owns_event()` from
  `0007_roles_and_access.sql`, so only the event's assigned customer or
  an admin can read, write, or delete it.
- **Display to guests**: `get_invite()` now also returns
  `card_image_path`. Since the bucket is private and a guest on
  `/i/[token]` has no Supabase session at all, `app/i/[token]/data.ts`
  signs a short-lived URL (1 hour) using the **service-role** client
  for that one path `get_invite()` already resolved for this guest's
  own event, after its own token check — a guest never supplies or
  controls the path, so this can't be used to read another event's
  image. The signed URL is generated fresh on every page load, not
  cached beyond that one request.
- **Personalized per guest (added 2026-12-04, decisions 5.28/5.29)**: the
  header "card" guests actually see isn't the raw uploaded photo, it's
  `app/i/[token]/card-image/route.tsx`, a `next/og` `ImageResponse`
  (rendering logic shared via `lib/card-image-render.tsx`) that
  composites that photo with the guest's name and their check-in QR code
  baked into the image itself. The same route is also what gets attached
  as the WhatsApp message's header image (see "WhatsApp" below), so a
  guest sees one consistent personalized card whether they open the link
  or receive it on WhatsApp.
- **Configurable placement (decision 5.29)**: a real uploaded invitation
  design has its own artwork and its own specific blank spot for a name
  (an underlined line, a particular corner, whatever the designer put
  there), a fixed layout doesn't fit most real designs. `events.card_layout`
  (jsonb, shape in `lib/card-layout.ts`) stores the name's position, font
  (5 curated Google Fonts, bundled as TTFs in `assets/fonts/` and loaded
  via `lib/card-fonts.ts` for Satori, not fetched from Google at render
  time), size, and color, plus the QR code's position and size. Configured
  via a drag-and-drop editor at `/dashboard/events/[eventId]/card-layout`
  (mirrored under `/admin`) — drag either element directly onto a preview
  of the uploaded photo; the preview uses `next/font/google`-loaded
  versions of the same 5 fonts as a close approximation, with a "Preview
  real render" button that fetches an authenticated preview route
  (`.../card-layout/preview`) rendering through the *exact* same
  `lib/card-image-render.tsx` the real guest-facing route uses, so there's
  no drift between what the editor shows and what a guest actually gets.
- **No upload yet? A decorative default, not a 404 (decision 5.30)**: an
  event with no uploaded photo still gets a real card — a theme-colored
  design (corner frame, ornament divider, the event name, the guest's
  name, the QR) via `renderThemedCardImage()` in the same
  `lib/card-image-render.tsx`. No drag editor for this one (a solid
  color palette has no unpredictable blank spot the way a photo does,
  so one fixed layout fits every event using it). This is also why
  WhatsApp sending works for every event now, not only ones with an
  uploaded photo — see "WhatsApp" below.

## Access control & roles

No self-service signup (decision 5.8, 2026-10-10 — see `DECISIONS.md`).
Every account is one of three roles, set in `profiles.role`:

| Role | Home page | Can do |
|---|---|---|
| `admin` | `/admin` | Create every event, invite users, assign customers/scanners to events, and permanently delete a **closed** event (decision 5.32 — type the event name to confirm; cascades to every guest, RSVP, check-in, and delivery record, plus its uploaded card image). Also has full access to `/dashboard`'s guest list, CSV import, and delivery status pages for any event, to help a customer set things up. |
| `customer` | `/dashboard` | Manage their own assigned event(s): guest list, CSV import, invite sending, delivery status, edit event details. Cannot create or delete events. |
| `scanner` | `/scan` | Scan check-ins at their assigned event(s) only. No access to guest phone numbers/notes or anything else — least privilege by design (see the RLS note below). |

Access to a specific event comes from an `event_assignments` row
(`event_id`, `user_id`, `role`), not from owning anything. A customer
granted their own scan access on an event they organise (the "no scanner
hired" case) just has two assignment rows — `customer` and `scanner` — on
the same event; it's not a different kind of account.

**Creating accounts**: admin-only, via Users → Invite in `/admin`. Two
ways, both on the same form:

- Leave the password field blank and it sends a real Supabase invite
  email (`supabase.auth.admin.inviteUserByEmail`) — accepting it
  (clicking the link, then setting a password at `/auth/set-password`)
  *is* the email-verification step, so there's nothing else to configure
  for that.
- Type a password and it creates the account immediately
  (`supabase.auth.admin.createUser` with `email_confirm: true`), no
  email involved at all. Meant for door staff being onboarded on the
  spot — the admin tells them the password directly. Any admin can
  also reset an existing account's password anytime from Users → Set
  password on that row, same underlying admin API
  (`auth.admin.updateUserById`), e.g. if someone forgets theirs — there's
  no self-service "forgot password" flow.

**Getting a prospective customer in the door**: the public landing page's
"Sign up" button doesn't create an account — it goes to `/inquire`, a
lead-capture form (name, phone, optional email/event type, a message)
that inserts into the `enquiries` table, plus a "message us on WhatsApp
instead" link for people who'd rather just text
(`https://wa.me/255766148900`). Submissions show up read-only in
`/admin/enquiries`; the admin follows up and, if they want to proceed,
invites them through the normal Users → Invite flow above. `enquiries`
has its own RLS: public `INSERT` (no token/event to validate against,
so a plain policy does the job — see `0010_enquiries.sql`), admin-only
`SELECT`. Each submission also triggers a best-effort notification
email to `notifications@elmntrx.co.tz` via `lib/email.ts` (see the
`SMTP_*` vars in `.env.example` — that same mailbox both sends and
receives, so nothing here ever needs the main `info@` inbox's
password) — a failed send is only logged server-side, never shown to
the person submitting, since the enquiry itself is
already safely stored by that point regardless.

**Bootstrapping your first admin** — nothing in the UI can do this, since
inviting a user itself requires an existing admin session:

1. Supabase dashboard → Authentication → Users → Add user. Give them a
   password directly so they can log in immediately (or use "Send
   invite" — either works, since `profiles` is what actually grants the
   admin role, not how the auth user was created).
2. In the SQL Editor, run (replace both values):
   ```sql
   insert into profiles (id, email, role)
   values (
     (select id from auth.users where email = 'you@example.com'),
     'you@example.com',
     'admin'
   );
   ```

Every other account — admin or otherwise — goes through the in-app invite
flow from then on.

**Scanning (Phase 5, v1 — online-only)**: `/scan` lists a signed-in
scanner's assigned events; `/scan/[eventId]` is the actual check-in
screen — camera QR scan (via `html5-qrcode`) with a manual
paste/type-the-code fallback, calling `scan_check_in()`
(`0008_scan_checkin.sql`) for each scan. `/scan/[eventId]/guests` is a
read-only attendee list with search and a live "N / total checked in"
count, backed by `scan_list_guests()` (`0009_scan_guest_list.sql`) — a
scanner still never gets a guest's phone number, email, or notes, only
check-in-relevant fields. The customer's own guest list
(`/dashboard/events/[eventId]/guests`) shows the same check-in status
too, via their existing full RLS access. See decisions 5.10/5.11 in
`DECISIONS.md` for the full authorization model and why scanning is
online-only for now (every scan is a live request; there's no local
queue yet — see "Not built yet" below).

Reachable three ways: the Users → "Set password" page covers getting a
scanner account logged in without email (decision 5.9); from an admin's
event page (always, a "Scan" button); from a customer's own event page
(only if the admin granted them a `scanner` row on it, decision 5.8's
"no door staff hired" case).

**Not built yet**: offline support (queuing scans locally and syncing
when back online — the brief's #1 non-negotiable, deliberately deferred
to v2, see decision 5.10) and the per-event PIN/join-code system's own
check-in path (decision 5.7's schema — `scanner_codes`,
`scanner_sessions` — still exists, but, like the rest of Phase 5 before
this pass, never had a UI or write path built for it; door staff without
a pre-provisioned account still have no way to scan today).

## Seed script

`scripts/seed-demo.mjs` creates (or reuses) an organisation for a given
signed-up user, one demo wedding event using the "Garden" theme, and 20
guests with realistic Tanzanian names and `+255` phone numbers. It's plain
JS on purpose — no TypeScript runner needed to seed some rows.

```bash
npm run seed:demo -- you@example.com
```

If you don't have a way to run Node against your Supabase project (no
outbound network access from wherever you're working, no local clone), use
`supabase/seed/demo-seed.sql` instead: edit the email at the top, then paste
and run the whole file in the Supabase SQL Editor. It does the same thing,
just as plain SQL — safe to rerun, and it adds a new event each time rather
than deduplicating.

## Delivery (Phase 4)

**Live status as of 2026-10-10**: confirmed working end-to-end, both via
a direct API test and through the deployed app itself — clicking
"Retry" on a guest whose send had failed (back when `HUDUMASMS_API_KEY`
wasn't yet set in Vercel) delivered a real SMS once the key was added.
First real SMS in this project's history, on day one of switching to
HudumaSMS — `ZUKAEVENTS` was `Active` as a sender immediately, no
approval wait. (NextSMS, the original provider, is gone — see decision
5.1's 2026-10-10 entry in `DECISIONS.md` for why.)

No job queue and no third-party job-queue vendor (see decision 5.1's two
2026-09-23 revisions in `DECISIONS.md` — first Inngest was dropped for
Supabase `pg_cron`/`pg_net`, then that was dropped too, after live
debugging showed real friction with `pg_net`'s async two-step
dispatch/collect split and its SQL/plpgsql business logic having no unit
test story). Sending is a single direct, synchronous call:

1. A "Send"/"Resend" button per guest, or "Send to all pending" on the
   guest list, builds the guest's personalized message and invite link in
   TypeScript (`lib/i18n.ts`'s `getInviteSmsText`), then calls
   `HudumaSmsProvider.send()` (`lib/delivery/hudumasms.ts`) directly from
   the server action (`delivery-actions.ts`) and waits for the result.
2. Whatever HudumaSMS returns — success or failure — is logged
   immediately as one `delivery_events` row (`sent` or `failed`, with the
   provider's message ID or error code/message). `delivery_events` is the
   only source of truth; there's no separate queue table.
3. A failed send (any reason — bad number, insufficient credit, network
   error, HudumaSMS 5xx) is logged once and left for the organiser to
   retry manually via the "Retry" button on the delivery status page. No
   automatic retry.

**Setup**: put your real HudumaSMS API key into `HUDUMASMS_API_KEY` in
`.env` (local) or your Vercel project's environment variables (deployed)
— same as any other credential in this project, never committed to git.
Set `HUDUMASMS_SENDER_NAME` only to override the default `ZUKAEVENTS`.

If you previously applied `0004_send_jobs_pg_cron.sql` (an earlier,
now-abandoned architecture), apply
`supabase/migrations/0005_drop_send_jobs_pg_cron.sql` to tear down the
`send_jobs` table, its two scheduled functions, and their `pg_cron`
schedules first. Every project (fresh or not) needs
`0006_hudumasms_provider.sql`, which adds `'hudumasms'` to
`delivery_events.provider`'s allowed values — it keeps `'nextsms'` in
that list too, purely so historical rows from before this switch stay
valid, even though the app never writes that value again.

**Auth**: HudumaSMS uses an `X-API-Key: <key>` header (get it from their
dashboard's Developer → API Keys tab). Every detail of their API —
endpoint, auth header, request/response shapes — was confirmed directly
from two live curl tests against the real account on 2026-10-10 (one
success, one deliberate 401), not inferred from docs or a blog post. See
the doc comment in `lib/delivery/hudumasms.ts` for the exact confirmed
JSON shapes.

**HudumaSMS webhooks aren't implemented**, and may not need to be:
their API exposes `GET /sms/:messageId` for polling a message's delivery
status instead of push webhooks — this app doesn't call it yet (delivery
status stops at `sent`, no `delivered`/`read` transitions), but that's a
smaller addition than building webhook signature verification from
scratch, whenever that's wanted.

**Trade-off worth knowing:** a bulk "Send to all pending" on a large
guest list sends one at a time, synchronously, inside a single server
action — real for a Phase 7 (500-guest) load test against Vercel's
function timeout, but not a concern at the guest-list sizes Phase 4
exercises. Revisit if/when that phase's load test shows it's actually a
problem (see DECISIONS.md's "5.1 revised again" entry).

## WhatsApp (Meta Cloud API)

Decision 5.2 deferred WhatsApp to "a later, isolated addition" — this is
that addition, added 2026-09-29. Same shape as HudumaSMS: `WhatsAppProvider`
(`lib/delivery/whatsapp.ts`) implements the same `DeliveryProvider`
interface and is called directly and synchronously from the same
`delivery-actions.ts`, no queue. The guest list shows separate "SMS" and
"WhatsApp" buttons per guest, plus a "Both" button (`sendInviteBoth` in
`delivery-actions.ts`, added 2026-12-02) that sends both channels for that
guest in one click, logged as two independent `delivery_events` rows —
one channel failing never blocks the other from being attempted. The
delivery status page's per-guest buttons (see the trade-off note below on
why they're not labeled Send/Resend per channel) don't have a "Both"
option, since by the time a guest shows up there, a channel has already
specifically failed and needs its own retry.

**Why a template message, not free text:** WhatsApp only allows free-form
text replies within a 24-hour window after the *user* messages the
business first. An organiser sending an invite is always
business-initiated, so it must go through a pre-approved message
**template** — there's no way around this, it's a Meta policy, not a
technical limitation this app could route around.

### One-time setup in Meta Business Manager

1. **System user + access token**: Business Settings → System users →
   Add. Assign it your WhatsApp Business Account with the
   `whatsapp_business_messaging` permission, then generate a token —
   pick the permanent (non-expiring) option, not the 23-hour test token.
   Copy it immediately; Meta only shows it once. → `WHATSAPP_ACCESS_TOKEN`.
2. **Phone Number ID**: your app's dashboard → WhatsApp → API Setup —
   the numeric Phone Number ID shown there, not the phone number itself.
   → `WHATSAPP_PHONE_NUMBER_ID`.
3. **Message template**: WhatsApp Manager → Message Templates → Create.
   Submit this body text (matches the existing SMS copy in
   `lib/i18n.ts`'s `getInviteSmsText`, so both channels read the same to
   a guest who somehow gets both) with 3 variables:

   English (`en_US`):
   > Hi {{1}}! You're invited to {{2}}. View your invite: {{3}}

   Swahili (`swa` — WhatsApp's own code for Swahili, **not** `sw`;
   confirmed against Meta's supported-languages list since it's a real
   gotcha that fails silently as "template not found" rather than an
   auth error): submit the same template name with this body as a
   second language/translation:
   > Habari {{1}}! Umealikwa kwenye {{2}}. Tazama mwaliko wako: {{3}}

   Use the same template `name` for both languages — this app requests
   whichever language code matches the event's language at send time.
   **Category matters and I won't guess it for you**: Meta's review
   decides whether this counts as `UTILITY` or `MARKETING`. An
   unsolicited event invite to someone who hasn't explicitly opted in to
   WhatsApp messages from you is a genuine gray area under Meta's
   Business Messaging Policy, not just a technicality — if Meta comes
   back with `MARKETING`, that template carries per-conversation cost
   and stricter opt-in expectations. Worth reading Meta's policy on
   this yourself before submitting, since it's a compliance call for
   your business, not something I can make for you.
   → `WHATSAPP_TEMPLATE_NAME` (the template's `name`, not its display title).
4. **Webhook** (Meta's "Configure Webhooks" dashboard step): Callback
   URL is `https://<your-deployed-domain>/api/webhooks/whatsapp`
   (`app/api/webhooks/whatsapp/route.ts` handles the verification
   handshake for real). Verify token is a secret you invent — put the
   same string in that field and in `WHATSAPP_WEBHOOK_VERIFY_TOKEN`.
   Not needed for local dev/testing, only for the dashboard to let you
   move past that step.
5. **Add payment / Business Verification**: pure Meta Business Manager
   steps with nothing in this codebase — follow their dashboard.

### Live status as of 2026-12-04

Fully live in production: permanent System User token, phone number
registered and verified, webhook configured, and the real `event_invite`
template approved (English + Swahili, as **Marketing** category — Meta's
own call on review, not Utility, despite trying for the cheaper tier
first).

**The approved template has a required Image header on every language
variant** — this wasn't the original plan (text-only, matching the SMS
wording), but it's what got approved, and Meta requires an image on
every single send through it, no exceptions. There's no way to omit it.

**That header image is personalized per guest**: `app/i/[token]/card-image/route.tsx`
(a `next/og` `ImageResponse`, same mechanism as `opengraph-image.tsx`)
composites either the event's uploaded photo (decisions 5.28/5.29) or,
for an event with no upload, a decorative theme-colored card (decision
5.30) with the guest's name and their check-in QR code baked directly
into the pixels. Every event has *some* card image this way — there's
no `missing_card_image` block in `delivery-actions.ts` anymore, 5.27's
original "an event with no upload can't send WhatsApp invites" stance
was closed by 5.30 giving every event a real card either way.
`lib/delivery/whatsapp.ts`'s `send()` takes a mandatory `headerImageUrl`,
and `delivery-actions.ts` points it at this app's own `/i/{token}/card-image`
URL (not a direct Supabase signed URL) — Meta fetches that route, which
resolves the private storage object server-side itself when there is
one, so Meta never touches Supabase directly. The exact same route also
powers the web invite page's hero image now, one image, two
destinations, and the web page no longer has a separate plain-text
fallback to branch on.

**Language code correction (decision 5.26)**: `WHATSAPP_LANGUAGE_CODES`
maps `sw` → `sw` directly, not `swa` as earlier (incorrect) documentation
assumed — this was only discovered via a real send failing with Meta's
own `template name (event_invite) does not exist in swa (132001)` error.
The approved template's actual language code is the authoritative source
here, not secondhand docs.

**Trade-off worth knowing:** no automatic WhatsApp→SMS fallback (the
original brief's Inngest-era plan had one). Building that needs the
webhook's POST handler fully wired to know whether a WhatsApp send
actually landed before falling back — right now POST only returns 200
so Meta doesn't disable the subscription, it doesn't process delivery
status into `delivery_events` yet (see the comment in
`app/api/webhooks/whatsapp/route.ts` for exactly what's left). Until
then, the guest list gives the organiser two explicit buttons (SMS,
WhatsApp) instead of guessing which channel to try.

**Also worth knowing:** `latest_delivery_status` is one denormalized
column per guest (whichever channel was attempted most recently wins),
not tracked separately per channel — see `sync_guest_delivery_status()`
in `0001_init.sql`. That's why the guest list's buttons are labeled
plainly "SMS" / "WhatsApp" rather than "Send"/"Resend": this app can't
tell from that column alone whether WhatsApp specifically was ever
tried for a guest whose last SMS succeeded.
