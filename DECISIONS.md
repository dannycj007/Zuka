# DECISIONS.md

Running record of every `>>> DECISION` checkpoint for ZukaEvents. Append-only — new decisions get added at the bottom, never edited in place. If a decision is later reversed, add a new entry, don't rewrite history.

---

## 2026-09-19 — 5.1 Background job runner

**Question:** What runs invite sends, retries, the WhatsApp→SMS fallback timer, and Sheets batching, given Vercel functions are short-lived?

**Choice:** Inngest.

**Reasoning:** Managed retries, dead-letter visibility, and native delayed/scheduled steps (needed for the WhatsApp→SMS fallback timer) with a strong Vercel/Next.js integration story. Avoids hand-rolling a queue, which the brief explicitly rules out.

---

## 2026-09-19 — 5.2 WhatsApp path

**Question:** Which messaging integration for v1 — Meta Cloud API, Twilio, a BSP, or SMS-first?

**Choice:** SMS-first via NextSMS. WhatsApp deferred to a later, isolated addition.

**Reasoning:** All the rich content (name, table, map, countdown, QR) lives on the `/i/[token]` web page, so the message only needs to deliver a link reliably. Avoids Meta business verification and template approval risk, which has already blocked this project once. The delivery layer is built channel-agnostic (a `DeliveryProvider` interface) so WhatsApp can be added later without touching the queue, webhook handling, or `delivery_events` schema.

---

## 2026-09-19 — 5.3 Google Sheets connection model

**Question:** One-way push with a shared service account, two-way sync, or per-organiser OAuth?

**Choice:** One-way push, single service account.

**Reasoning:** Simplest auth setup (no OAuth flow, no per-organiser onboarding), and it's the only option that can't turn Sheets into a partial source of truth — matching the brief's "direction of data matters" rule directly.

---

## 2026-09-19 — 5.4 QR strategy

**Question:** Static signed token, short-lived rotating code, or static-by-default-with-rotating-opt-in?

**Choice:** Static signed token, no rotation option in v1.

**Reasoning:** Rotating codes require the guest to have a live connection at the door to show a fresh code, which conflicts directly with the brief's #1 non-negotiable (offline check-in) and the stated unreliability of guest connectivity in Tanzanian venues. The "forwarded screenshot" risk is already mitigated by the product's own duplicate-detection design (second scan fails and is logged/flagged to staff), so static tokens carry no unaddressed downside.

---

## 2026-09-19 — 5.5 Mobile money / contributions

**Question:** Build contribution collection in v1, and if so, via which aggregator?

**Choice:** No, not in v1.

**Reasoning:** Out of scope for the initial build. A `contributions` extension point will be kept in mind conceptually (e.g., room for a future table keyed to `event_id`/`guest_id`) but nothing will be built — no schema, no UI, no provider integration — until explicitly requested.

---

## 2026-09-19 — 5.6 Card designer scope

**Question:** Ship 3–5 fixed themes, or build the full drag-and-drop designer with ZIP export in v1?

**Choice:** 3–5 fixed, well-made themes. No designer in v1.

**Reasoning:** The designer is the least load-bearing part of the product for the core "guest gets in the door" outcome. Fixed themes ship faster and avoid building a rendering engine that has to match the editor preview, the live invite page, and the OG image exactly.

---

## 2026-09-19 — 5.7 Auth model for door staff

**Question:** Per-event PIN/join code, magic links, or named sub-accounts for scanner access?

**Choice:** Per-event scanner PIN/join code.

**Reasoning:** Gate staff are often hired for the night on a shared device. A PIN/join code gets a device scanning within seconds with no pre-provisioning, matching that reality better than magic links (needs contact info on file ahead of time, adds a delivery channel that can fail) or named sub-accounts (requires advance provisioning per staffer). `gate_label` is captured at code entry and `device_id` automatically, supporting the multi-gate duplicate/conflict logic required in Phase 5.

---

## 2026-09-23 — 5.1 revised: Background job runner (Inngest → Supabase pg_cron + pg_net)

**Question:** Phase 4 was built on Inngest per the original 5.1 answer. Reopened: no third-party job-queue vendor at all.

**Choice:** Supabase `pg_cron` + `pg_net`, with the actual NextSMS HTTP call made directly from Postgres (not a Supabase Edge Function).

**Reasoning:** Removes Inngest as a dependency and account entirely. `pg_net` is asynchronous — a SQL function fires the request and gets a request ID back immediately; the response arrives later in `net._http_response`, polled by a second scheduled function — so this needed two cron-scheduled functions (`dispatch_send_jobs`, `collect_send_responses`) instead of one, plus a `send_jobs` table to track request lifecycle between them. Chose direct `pg_net` calls over a Supabase Edge Function specifically to avoid introducing the Supabase CLI (`supabase functions deploy`) as a new tool in this project — everything ships as another SQL migration, the same paste-into-the-SQL-Editor workflow already in use throughout.

**Trade-off accepted:** the NextSMS integration logic now lives in SQL/plpgsql instead of TypeScript, which is harder to unit test (the previous `lib/delivery/nextsms.ts` and its 6 unit tests were deleted — no TS code makes the HTTP call anymore) and less naturally reusable for a future WhatsApp provider than the channel-agnostic `DeliveryProvider` interface from decision 5.2 would have been. Message text and the invite URL are still built in TypeScript (`lib/i18n.ts`, tested) and stored on the `send_jobs` row at queue time, so the SQL side stays purely mechanical (read a row, fire the request) rather than needing i18n or `NEXT_PUBLIC_SITE_URL` inside Postgres.

---

## 2026-09-23 — 5.1 revised again: Supabase pg_cron + pg_net → direct synchronous TypeScript send

**Question:** Live debugging of the pg_net-based pipeline (see the revision above) surfaced real friction with the approach itself, independent of the NextSMS API-discovery issues also hit along the way (wrong auth scheme, wrong sender ID — see the "Fix sender ID" and "Fix NextSMS auth" commits, both of which would have needed the same debugging under any implementation). Specifically: `pg_net` is asynchronous, requiring a two-step dispatch/collect split plus a `send_jobs` queue table instead of one direct call; the send logic lived in SQL/plpgsql, which is harder to debug live and has no unit test story; and `pg_net`'s own documentation is thin (had to source basic function signatures via web search rather than a proper reference).

**Choice:** Drop the queue and pg_net/pg_cron entirely. The organiser's "Send"/"Resend" click now calls NextSMS directly and synchronously from the Next.js server action, in TypeScript, the same shape as the original Inngest-era `lib/delivery/nextsms.ts` — restored, this time with the auth format and sender name corrected from live testing (Bearer token, not Basic; `ZUKA EVENTS`, not `ZUKA`).

**Reasoning:** The scaling concern that motivated moving off a direct call in the first place — a bulk "Send to all pending" risking Vercel's function timeout on a large guest list — is real but is a Phase 7 (500-guest load test) problem, not a Phase 4 one. Optimizing for it now, before a single real SMS had successfully sent, was solving the wrong problem first. `supabase/migrations/0005_drop_send_jobs_pg_cron.sql` tears down everything `0004` added (the `send_jobs` table, both scheduled functions, both cron schedules), keeping `pg_net`/`pg_cron` themselves enabled but unused rather than risking dropping extensions something else might depend on.

**Trade-off accepted (again, in the other direction from the previous revision):** back to no automatic retry on transient failures — a failed send (any reason) is logged once and left for the organiser to retry manually via the existing "Retry" button, rather than the automatic-retry-up-to-3-times behavior the pg_net version had. Simpler code, and matches what the brief's Phase 4 "done when" criterion actually requires (see a failure with a usable reason — not automatic retry).

---

## 2026-09-24 — UI redesign around the brand logo

**Question:** The organiser-facing app (auth, dashboard, event/guest management, delivery status) had shipped with zero visual identity — plain black-on-white Tailwind defaults from the Next.js starter, no brand colors, no shared components. The user supplied a finished ZukaEvents logo (orange-to-purple gradient "Z" on near-black, African geometric pattern accents, "Invite · Connect · Celebrate.") and asked for the UI to be redesigned around it, deferring the SMS/WhatsApp delivery debugging for later.

**Choice:** Dark theme (`#0b0a10` background, `#15131c` surface) with the logo's orange (`#f5811f`) → purple (`#8b2fe8`) gradient as the signature accent (primary buttons, active nav underline, headings via `.text-brand-gradient`), a faint two-tone diagonal-line pattern behind the whole app echoing the motif behind the logo's Z, and Poppins (display/headings) + Inter (body) via `next/font/google`. Built a small shared component set (`components/ui/`: `Button`, `Card`, `Badge`, `PageHeader`, `StatTile`, `Logo`) plus reusable form classes (`field-input`, `field-label`, etc. in `globals.css`) so every page draws from the same system instead of repeating Tailwind utility strings. Scope is the organiser app only — the 5 guest-facing invite themes (decision 5.6) already have their own decided brand identity per event and are untouched.

**Reasoning:** A from-scratch component layer (rather than restyling each page's inline Tailwind classes independently) keeps the ~20 touched files visually consistent and makes the next new page cheap to build correctly. Tokens live in CSS custom properties (`--brand-orange`, `--surface`, etc.) rather than hardcoded hex in components, so the palette can be adjusted in one place if the brand evolves.

**Verification note:** typecheck, lint, the full unit test suite, and a production build all pass. Visually confirmed via a headless-browser screenshot of the login and signup pages (the only organiser pages that render without a live Supabase session) — the dashboard, event, and guest pages use the same shared components and passed typecheck/build, but weren't screenshotted live since this sandbox can't reach a real Supabase project. Worth a quick look once deployed.

---

## 2026-09-29 — 5.2 fulfilled: WhatsApp via Meta Cloud API directly

**Question:** Decision 5.2 (2026-09-19) deferred WhatsApp to "a later, isolated addition," built channel-agnostic from the start specifically so this wouldn't require touching the send action or `delivery_events` schema. The user has a Meta Business Manager account (not yet verified) and asked to build on Meta's Cloud API directly, rather than a BSP like Twilio — confirmed via an explicit choice, not assumed, since the original 5.2 reasoning had specifically flagged "Meta business verification and template approval risk" as the reason SMS shipped first.

**Choice:** `WhatsAppProvider` (`lib/delivery/whatsapp.ts`) implements the existing `DeliveryProvider` interface, called directly and synchronously from `delivery-actions.ts` — same shape as NextSMS, no queue. `SendMessageInput` (`lib/delivery/provider.ts`) gained two optional fields, `templateParams` and `language`, since WhatsApp can't send free text to a guest who hasn't messaged first (Meta's 24-hour customer-service-window policy) — every send must be a pre-approved template with ordered `{{1}}`, `{{2}}`, ... substitutions, not a single text blob like SMS. The guest list and delivery status pages show separate SMS/WhatsApp buttons per guest rather than one unified "Send," since `latest_delivery_status` is one denormalized column per guest (see `sync_guest_delivery_status()` in `0001_init.sql`) with no per-channel tracking — the app has no reliable way to know "was WhatsApp specifically ever tried for this guest" to justify a "Resend" label. Also built `app/api/webhooks/whatsapp/route.ts`'s GET handshake for real (unlike NextSMS's still-501 webhook stub) since Meta's verification protocol is standard and well-documented, confirmed via multiple independent sources rather than guessed.

**Reasoning:** Every technical detail here (endpoint shape, auth header, template payload structure, response/error shapes, and critically the language code) was verified via web search before writing any code — developers.facebook.com itself is unreachable from this sandbox, so each claim was cross-checked against 2+ independent sources (other BSPs' docs, Meta doc mirrors) rather than trusted from a single page, learning directly from the NextSMS auth-scheme mistake earlier in this project (a single blog post's wrong `Basic` vs `Bearer` claim cost a full debugging session). That process caught a real, non-obvious bug before it shipped: WhatsApp's language code for Swahili is `swa`, not `sw` — this app's own internal convention (`Lang = "en" | "sw"`) would have been silently wrong here, failing as "template not found" rather than an obvious auth error. `WhatsAppProvider` maps this explicitly rather than assuming the two code systems match.

**Trade-off accepted:** no automatic WhatsApp→SMS fallback, despite that being part of the original Inngest-era plan (a "WhatsApp→SMS fallback timer" is mentioned in decision 5.1's first entry). Building that needs to know whether a WhatsApp send actually landed, which needs the webhook's POST handler fully processing `entry[].changes[].value.statuses[]` into `delivery_events` — left as a stub returning 200 (so Meta doesn't disable the subscription) but not yet parsed, same "stub honestly rather than fake it" posture as the NextSMS webhook. The organiser gets two explicit buttons instead. Also not built: bulk WhatsApp send (`sendAllPending` stays SMS-only) — WhatsApp conversations cost money per-recipient once Business Verification completes, so a bulk action needs its own confirmation UX before it should exist, not reuse SMS's.

**Live status:** code is written and unit tested (`lib/delivery/whatsapp.test.ts`, 8 tests, all passing) but **unverified against the real API** — the user's Business Manager account exists but hasn't completed Business Verification, which limits sending to 5 manually-added test recipients until it does. No message template has been created/submitted yet either. See README's "WhatsApp (Meta Cloud API)" section for the exact template text to submit and a flagged compliance question this project can't answer on the user's behalf: whether Meta will categorize an unsolicited event invite as `UTILITY` or `MARKETING`, which affects cost and opt-in requirements.

---

## 2026-10-10 — 5.1 provider swap: NextSMS → HudumaSMS

**Question:** NextSMS's `ZUKA EVENTS` sender ID never got approved despite the extensive live-debugging saga across September (wrong auth scheme discovered and fixed, wrong sender ID discovered and fixed, a direct-synchronous architecture rewrite) — every real send attempt still failed. The user asked to move the SMS integration to a different provider entirely.

**Choice:** HudumaSMS, a provider the user already had a working account with. `HudumaSmsProvider` (`lib/delivery/hudumasms.ts`) is a drop-in replacement for `NextSmsProvider`, implementing the same `DeliveryProvider` interface, called the same way from `delivery-actions.ts`. `NextSmsProvider`, its test file, and its 501-stub webhook route were deleted outright rather than kept dead in the tree — this is a full swap, not an additional option alongside SMS's existing WhatsApp alternative.

**Reasoning — verification method, not just the result:** every API detail (endpoint `https://api.huduma.cloud/api/v1/sms/send`, the `X-API-Key` auth header, the request body shape `{senderName, recipientPhone, message}`, and critically both the success response shape and a real error response shape) came from the user running two live `curl` commands against their actual account and pasting back the raw output — one real successful send (confirmed delivered) and one deliberate 401 with a wrong key. This is a stronger source than either of this project's two previous provider integrations: better than NextSMS's (a public blog post that turned out to have the wrong auth scheme, discovered only after a long debugging session) and better than WhatsApp's (web search cross-referenced against multiple sources, since Meta's own docs are unreachable from this sandbox, but still secondhand). Unit tests in `hudumasms.test.ts` assert against these exact captured response bodies rather than invented ones.

**First real send:** the first `curl` test was also the first real, successfully delivered SMS in this entire project's history — `ZUKAEVENTS` showed as an `Active` sender ID immediately on HudumaSMS, with no approval-pending period at all, unlike NextSMS. Confirmed again through the deployed app itself the same day: a guest's "Retry" button, previously failing with `missing_api_key` because `HUDUMASMS_API_KEY` hadn't been added to Vercel yet, succeeded once the key was set — the full path from UI click through `HudumaSmsProvider` to a delivered message works end-to-end, not just the raw API call.

**Schema note:** `delivery_events.provider` has a `CHECK` constraint (`0001_init.sql`) that only allowed `'nextsms' | 'whatsapp'`. `0006_hudumasms_provider.sql` adds `'hudumasms'` to that list. It deliberately does **not** remove `'nextsms'` — a `CHECK` constraint validates every existing row when replaced, so dropping it would break the migration on any project that already has real NextSMS-era `delivery_events` history (none exists in this project since no NextSMS send ever succeeded, but the migration is written to be safe regardless). `lib/types/database.ts`'s `DeliveryProvider` type keeps `"nextsms"` for the same reason — type-level accuracy for rows that could exist, even though no code path writes that value anymore.

**Not changed:** `lib/delivery/provider.ts`'s `SendMessageInput`/`SendMessageResult` shapes needed no changes — `HudumaSmsProvider` uses the same plain `{to, text}` shape `NextSmsProvider` did, since HudumaSMS (like NextSMS, unlike WhatsApp) sends free-form text with no template/approval requirement.

---

## 2026-10-10 — 5.8 Platform roles & access control

**Question:** Every event, from Phase 1 on, has belonged to whoever signed up and created it — a pure self-service model (`organisations.owner_user_id`, one user per org, one org owns its own events). The user asked for a fundamentally different model instead: a public landing page with a "Sign in" button, and three account roles — admin, customer, scanner — implementing least-privilege access. Events are created by the admin alone, who then assigns customer(s) and, optionally, a scanner to each one. Some events have no hired scanner at all; for those the admin instead grants the customer their own scan access on that same event.

This reopened two earlier decisions rather than just adding to them: it replaces self-service signup entirely, and it sits next to decision 5.7 (per-event PIN/join-code scanner access), which was explicitly chosen so door staff hired for one night never need a pre-provisioned account.

**Choice, confirmed with the user before building (three forks, all taken on the recommended option):**
1. **Admin is platform-wide**, not per-organisation — one admin tier (ZukaEvents' own operators) sees and creates every event across every customer, rather than each signed-up org getting its own internal admin/customer/scanner roles.
2. **Self-service signup is gone.** No public `/signup` anymore. Every account — admin, customer, or scanner — starts as an admin-sent invite. Accepting that invite (clicking the emailed link, then setting a password) *is* the email-verification step; there's no separate verification flow to build, since a bounced or unreachable invite email simply never gets accepted.
3. **The existing PIN/join-code scanner system is unchanged** (decision 5.7 stands as originally reasoned). A new, separate `scanner` profile role is for staff the admin pre-assigns ahead of time, or for granting a customer their own scan access on their own event — not a replacement for the fast, account-free door-staff flow.

**Schema (`0007_roles_and_access.sql`):**
- `profiles` (`id` -> `auth.users`, `role`: `admin`/`customer`/`scanner`, `email`, `full_name`). `email` is denormalized from `auth.users.email` specifically so the admin's "assign to event" form can look a user up with a plain table query — `auth.users` isn't queryable through the regular client at all, by design, and routing every lookup through the Admin API would have made a simple form needlessly heavy.
- `event_assignments` (`event_id`, `user_id`, `role`: `customer`/`scanner`, unique per triple). This is the whole mechanism: access to a specific event is "do you have a row here," not "do you own the org this event belongs to." A customer granted scan access on their own event is just a *second* assignment row for the same user on the same event — not a different account kind, not a separate table, not a special case anywhere in the RLS.
- `organisations` repurposed from the access-control boundary into a lightweight, admin-managed client directory (`owner_user_id` renamed to `created_by`, nullable) — still useful for grouping events under a client's name for display, no longer load-bearing for permissions.
- RLS: `auth_owns_event()` — the function `guests`, `delivery_events`, `check_ins`, and `scanner_codes`/`scanner_sessions` policies already all gated on — was **redefined in place** (`create or replace function`) rather than renamed, so none of those existing policies needed to change at all. It now means "admin, or has a `customer` row in `event_assignments` for this event" instead of "owns the org." Every table that already trusted that one function inherited the new access model for free. `events` itself got new policies directly (select: admin or any assignment row; insert: admin only; update: admin or assigned customer; delete: admin only).

**A `scanner`-role account is deliberately granted no direct RLS access to `guests` or `check_ins` in this migration.** Least privilege means a scanner account should never be able to read a guest's phone number, email, or notes just to validate a QR code at the door — it needs a narrow, security-definer validation function (same shape as `get_invite`/`submit_rsvp` from Phase 3) that returns only check-in-relevant fields. That function doesn't exist yet because the actual scanning UI doesn't exist yet (see below) — building the RLS access without the function to go with it would have meant either over-granting now or under-building the real feature later, so both are deferred together to the same follow-up pass.

**Two judgment calls made without a separate checkpoint**, flagged to the user rather than silently assumed:
1. An assigned customer can still **edit** their own event's details (venue, date, theme, etc.) after the admin creates it — only *creation* is admin-only, per the explicit requirement. Deletion is admin-only too (judged a safer default than letting a customer delete their own event outright).
2. `/dashboard` (guest list, CSV import, delivery status) is now shared between the `customer` and `admin` roles, rather than giving admin a duplicate copy of all that UI under `/admin`. Admin needs full operational access to help a customer's event along; RLS (admin passes every `auth_owns_event()` check unconditionally) already made this safe, so `lib/profile.ts`'s `requireAnyRole()` just had to let both roles into the route tree instead of only `customer`.

**What else changed:** public `/signup` deleted outright (not stubbed/redirected — it has no reason to exist). `/dashboard/events/new` (self-service event creation) deleted; event creation lives at `/admin/events/new` only, sharing the field-parsing/validation helpers (moved to `lib/event-form-fields.ts`, since a `"use server"` file's exports must all be callable Server Actions — the plain helpers couldn't stay in the old `app/dashboard/events/actions.ts` once `createEvent` moved out). New `/auth/set-password` page handles the "finish accepting an invite" step for every role. `scripts/seed-demo.mjs` and `supabase/seed/demo-seed.sql` updated to create a `profiles` row and an `event_assignments` row (not just an org) for the seeded user, since the dashboard now reads from `event_assignments`, not org ownership.

**Bootstrapping the first admin:** nothing in the UI can create the first admin account, by design — `inviteUser` itself requires an existing admin session. The only way in is via the Supabase dashboard directly: add a user under Authentication → Users, then insert their `profiles` row with `role = 'admin'` via the SQL Editor. Documented in README rather than built as a script, matching this project's existing posture of using the Supabase SQL Editor directly for one-off setup steps.

**Deferred, deliberately, to a follow-up pass:** the actual QR-scanning camera UI. Phase 5 (check-in/scanning) was never built in this project before this point — only its schema (`scanner_codes`, `scanner_sessions`, `check_ins`) existed. `/scan` currently just lists a scanner-role account's assigned events with a placeholder. Building the real thing needs its own decision: is it a true offline-capable PWA (the original brief's #1 non-negotiable, and `lib/supabase/admin.ts` already carries a doc comment anticipating "the PWA scanner's offline cache"), or an online-only v1 first? That's a real product/engineering trade-off, not something to assume silently the way the rest of this pass's judgment calls were small enough to just flag and proceed.

---

## 2026-10-10 — 5.9 Admin-set passwords (door staff can't always verify email)

**Problem, hit live:** the first real scanner invite under decision 5.8's model stalled — the invited scanner couldn't finish setting a password because their invite email either hadn't arrived or hadn't been accepted yet, so `/auth/set-password` had no session to act on. Email-verification-by-invite-link is a bad fit for the actual hiring pattern of door staff: hired same-day, often without reliable access to the inbox the admin used for the invite, with no time pressure to wait on mail delivery before the event starts.

**Choice:** `inviteUser` (`app/admin/users/actions.ts`) now takes an optional password field on the same form. Left blank, it's the original emailed-invite flow, unchanged. Filled in, it calls `supabase.auth.admin.createUser({email, password, email_confirm: true})` instead — creates the account immediately, `email_confirm: true` skips Supabase's own confirmation requirement, no email sent at all. The admin is responsible for getting that password to the person directly (tell them in person, message it) — there's nothing to click, nothing to wait on.

Added alongside it: `setUserPassword`, a new action letting the admin reset *any* existing account's password the same way (`auth.admin.updateUserById`), reachable from Users → "Set password" on any row (`/admin/users/[id]/password`). This is also the project's only password-recovery path — there's no self-service "forgot password" flow, consistent with decision 5.8's "no self-service anything" posture, so admin-reset is how a locked-out user (of any role, not just scanner) gets back in.

**Why this doesn't weaken anything:** both paths still go through the same admin-only `createUser`/`inviteUserByEmail` choice at account-creation time (`inviteUser` already required `requireRole(supabase, "admin")`), and `setUserPassword` requires the same. Nothing here is reachable by anyone but an authenticated admin. Passwords are written, never read back — Supabase Auth hashes them; there's no "view current password" anywhere, by construction, not by omission.

---

## 2026-10-10 — 5.10 Phase 5, v1: online-only QR check-in

**Question:** decision 5.8 deferred the actual scanning UI, flagging a real trade-off: build it as a true offline-capable PWA from the start (the original brief's #1 non-negotiable), or ship an online-only v1 first and add offline later. Asked the user directly rather than assuming; they chose online-only first.

**Scope of this pass:** the authenticated-scanner-account flow only (`/scan/[eventId]`, reachable by a dedicated `scanner` profile, an admin, or a customer holding an admin-granted `scanner` event_assignments row on their own event). The separate per-event PIN/join-code system for one-night hired door staff (decision 5.7 — `scanner_codes`, `scanner_sessions`) is untouched; it still has no check-in write path of its own, same as before this pass, and is still deliberately the right tool for its specific case (staff with no pre-provisioned account). The two systems aren't related beyond sharing the same `check_ins` table and `result` values.

**Schema (`0008_scan_checkin.sql`):**
- `check_ins.guest_id` made nullable. It was `NOT NULL` since 0001_init.sql, but the `result` check constraint already allowed `'invalid'` (a scanned code matching no guest at all) — there's no guest row to reference in that case, so the original schema couldn't actually log the one result value it already named. One-column fix, flagged rather than silently loosened since it relaxes a constraint on an existing table.
- `scan_check_in(p_event_id, p_token, p_gate_label)` — same shape as `get_invite`/`submit_rsvp` (Phase 3): a narrow, security-definer function, not a broad RLS grant on `guests`/`check_ins`. This is the function decision 5.8 explicitly deferred building. Authorization is `is_admin()` or `has_event_role(p_event_id, 'scanner')` — deliberately **not** `'customer'` too: an assigned customer without an explicit scanner grant still can't scan their own event, matching 5.8's framing of that as a separate, admin-granted capability rather than something owning the event implies. One `check_ins` row is always written, whatever the result, preserving the append-only table's purpose as a complete audit trail (including junk/garbage scans, now that `guest_id` can be null for those).
- `p_event_id` is the event the *scan is happening at* (the device's selected event), intentionally independent of the token's actual `guests.event_id` — comparing the two inside the function is how `'wrong_event'` gets detected, matching the "denormalized from guests.event_id" comment on `check_ins.event_id` in the original 0001_init.sql schema note (it's a copy that's expected to legitimately diverge from the guest's real event on exactly this result).

**QR reading — new dependency, confirmed with the user first:** camera-based scanning needs either the browser's native `BarcodeDetector` API (zero new dependencies, but only reliably available on Chromium-based browsers — Chrome/Edge on Android, not Safari/iOS) or a JS library with broader device support. Asked the user explicitly, since this project requires approval before adding any npm package; they chose the library over the native-only option. Added `html5-qrcode@2.3.8` (Apache-2.0) — handles camera permission UI, device/back-camera selection, and decode-loop plumbing; `app/scan/[eventId]/scan-client.tsx` wraps it with the app's own result UI (guest name, category/table, a colored status badge per `CheckInResult`) rather than using its built-in scanner chrome. A manual text-entry fallback sits alongside the camera for devices where it can't get a camera stream at all.

**Token handling:** a guest's QR encodes their full invite URL (`${siteUrl}/i/${token}`, unchanged from Phase 3 — see `lib/qr.ts` and `app/i/[token]/page.tsx`), not a bare token. `extractToken()` in `app/scan/[eventId]/actions.ts` takes the last `/`-separated path segment, which also makes the manual-entry fallback accept either a pasted full link or a bare token typed in by hand.

**`npm install` surfaced 8 pre-existing vulnerabilities (7 high, 1 critical)** in unrelated packages already in the tree — `next` itself (a critical RCE in `next/og ImageResponse`, GHSA-vcvr-r3jv-pc5j, among several others fixed in 16.4.0), `sharp`, `source-map-js`, and `braces` (via `eslint-config-next`, dev-only). None are new: `html5-qrcode` itself added exactly one package with no vulnerable transitive dependencies. Flagged to the user as a separate, pre-existing item — not fixed as part of this pass, since `next@16.4.0` is a version bump outside this change's scope and deserves its own look rather than a drive-by `npm audit fix --force`.

**Deferred to v2, by the user's explicit choice:** offline support — queuing scans in local storage when the device has no connection and syncing once it does, which is the original brief's #1 non-negotiable. Every scan in this v1 is a live round-trip to `scan_check_in()`; a venue with unreliable connectivity (the stated norm for Tanzanian venues per the brief) will see scans simply fail to submit rather than queue. This is a known, accepted gap for v1, not an oversight.

---

## 2026-10-10 — 5.11 Scanner + customer attendee list

**Request:** both a scanner and the event's customer should be able to see the full guest list with each person's current check-in status, not just scan codes one at a time — e.g. answering "has the Mwangi family arrived yet?" without scanning anyone.

**Customer side:** no new backend needed. A customer already has full RLS access to their own event's `guests` rows (unchanged by this pass); `app/dashboard/events/[eventId]/guests/page.tsx` just wasn't selecting or displaying `checked_in_at`/`checked_in_gate`. Added a "Checked in" column (badge + timestamp + gate, same visual language as the RSVP/delivery columns already there).

**Scanner side:** needed a new function — a `scanner` profile still has no direct RLS access to `guests` (decision 5.8's least-privilege stance, upheld again in 5.10's `scan_check_in()`), so a plain `.from("guests").select()` was never an option. `scan_list_guests(p_event_id)` (`0009_scan_guest_list.sql`) is the same shape again: security-definer, same authorization as `scan_check_in()` (`is_admin()` or a `'scanner'` row on this event, raising on anything else), returning only check-in-relevant fields — no phone, email, notes, or dietary info, same omissions as `get_invite`. `/scan/[eventId]/guests` renders it with a client-side search box (name/category/table) and a "N / total checked in" count; cross-linked with the scan screen itself ("Guest list" / "Scan" buttons each way).

---

## 2026-10-10 — 5.12 Public landing page redesign

**Request:** recreate the public landing page (`app/page.tsx`) to mimic a reference screenshot — a richer marketing-site layout (sticky nav, hero with a visual card, a feature strip, a 6-card feature grid, a numbered "how it works," a split content section, a closing CTA band, footer) — modernized, with animations.

**Visual structure matched closely**; copy and features were rewritten to describe what this product actually does, not transcribed from the reference. The reference was a generic template mockup whose copy didn't match this product in three concrete ways, each adapted rather than copied:
1. **CTAs.** The reference has both "Sign in" and "Create your event" in the nav/hero/CTA band — a self-serve signup flow. This product has none (decision 5.8: every account is admin-provisioned). Every CTA here points at `/login`, with the existing "Accounts are set up by your event admin" line kept near the primary one.
2. **Pricing tiers.** The reference showed three fabricated tiers (a free plan, "KES 2,500/event," "unlimited/let's talk") with M-Pesa payment claims. None of that exists — there's no billing system, no self-serve checkout, no payment processing built or planned at this stage (`contributions`/payments were explicitly marked out of scope earlier in this project). Publishing invented prices on a real product's live page would be actively misleading, not just a stylistic liberty, so the section was dropped rather than filled with placeholder numbers.
3. **Scope claims.** The reference says "Built for East Africa" / "Kenya and Tanzania" and claims offline-capable check-in. This product is Tanzania-only by construction (`Africa/Dar_es_Salaam` timezone, Tanzanian phone-number validation, `en`/`sw` language toggle — nothing Kenya-specific exists), and scanning is online-only as of decision 5.10 (offline is explicitly deferred to v2). Copy says "Built for Tanzania" and lists real, shipped capabilities (WhatsApp-first delivery, Swahili/English invites, Tanzanian phone validation) instead.

Every other section's content was pulled from what's actually built: the "system features" grid names the 5 fixed themes, QR entry, guest management, the live attendee list (decision 5.11), automatic WhatsApp/SMS sending; "how it works" matches the real event → invite → RSVP → scan flow.

**Animations — no new dependency.** `components/ui/reveal.tsx` is a small IntersectionObserver wrapper (`.reveal`/`.is-visible` in `app/globals.css`) that fades+rises each section in once as it scrolls into view; above-the-fold hero content uses a plain staggered CSS `fade-in-up` instead, since it's visible immediately and has nothing to scroll past. A couple of blurred, slowly-drifting gradient blobs (`@keyframes blob-drift`) sit behind the hero and the closing CTA card, and the hero's two floating "RSVP confirmed" / "Checked in ✓" badges bob gently (`float-slow`/`float-slower`) — all CSS, all disabled under `prefers-reduced-motion: reduce`. Verified by scripted Playwright screenshots: one before any scroll (confirms sections wait to reveal rather than rendering broken/empty) and one after scrolling the full page (confirms every section actually renders once triggered).

**New files:** `components/landing/` (nav, hero, feature-strip, system-features, how-it-works, tanzania-section, final-cta, footer, icons — hand-drawn inline SVGs matching `NavArrows`' stroke style, not an icon library) and `components/ui/reveal.tsx`. `app/page.tsx` keeps its existing signed-in-redirect logic unchanged, now rendering these sections instead of the old single-column layout.

---

## 2026-10-10 — 5.13 Landing page: themes and pricing sections

**Request:** add a themes section (card templates for customers to browse) and a pricing section to the landing page, with real rates: SMS 100 Tsh, WhatsApp 1000 Tsh per message, plus a worked-example formula for both card and message pricing.

**Resolved a contradiction before building anything**, rather than guessing: the user's own worked example ("3 × 100 × 1,500 Tsh = 450,000 Tsh") used 1,500 Tsh/message, which matches neither the stated SMS (100) nor WhatsApp (1000) rate. Asked directly — confirmed 100/1000 are correct and 1,500 was a leftover placeholder from wherever that example text originated, not a real third rate. Also asked whether the 5 real themes (Classic/Garden/Royal/Sunset/Waves) share one card price or each has its own, since only an illustrative "50 Tsh" example was given and no real per-theme breakdown — confirmed flat 50 Tsh/card across all five. Didn't fabricate any of these numbers; this is real pricing copy going on a live page.

**Themes section** (`components/landing/themes-section.tsx`, `#themes`): 5 cards using the exact same names and hex colors as the real fixed theme catalog seeded by `0003_public_invite_access.sql` (decision 5.6). Kept as a static array rather than querying the `themes` table — the landing page is unauthenticated, and `themes_select_authenticated` (`0002_rls.sql`) only grants `SELECT` to signed-in users, so a live query would need its own RLS change for what's otherwise just display copy matching data that already exists elsewhere in the codebase. Flagged in a code comment: if the real theme palette ever changes, this file needs a matching update since nothing enforces the two stay in sync.

**Pricing section** (`components/landing/pricing-section.tsx`, `#pricing`): three rate cards (cards, SMS, WhatsApp) each with a correctly-computed worked example, plus a combined example mirroring the user's own "invite + 2 reminders" framing (3 × 100 guests × 1000 Tsh WhatsApp = 300,000 Tsh), fixed to the confirmed rate rather than carrying over the inconsistent 1,500 figure. Purely informational, like the rest of the landing page since decision 5.12 — there's still no billing/checkout system in this product, so every CTA continues to route to `/login`, not a payment flow. Nav and footer link lists extended to include both new sections (`Pricing` replaces nothing; `Themes` added alongside `Features`/`How it works`).

---

## 2026-10-10 — 5.14 Card price correction: 50 → 1500 Tsh

**What happened:** immediately after 5.13 shipped, the user said "An invitation card costs 1500, so the example should be 3X100X1500 = 450000" — reintroducing the exact 1,500 figure that had just been resolved as a leftover placeholder, but now asserting it as the real card price. Two follow-up rounds of `AskUserQuestion` were needed because the first two answers contradicted each other (card = 1,500 with SMS/WhatsApp unchanged at 100/1000, vs. a ×3 messaging formula implying SMS or WhatsApp was actually 1,500) — rather than pick one silently, asked a third, maximally explicit question listing all three final numbers together. Confirmed: **card 1,500 Tsh, SMS 100 Tsh, WhatsApp unchanged at 1,000 Tsh.**

**Change:** `CARD_PRICE_TSH` in `pricing-section.tsx` updated from 50 to 1500 (its worked example now reads `100 guests × 1,500 Tsh = 150,000 Tsh`). SMS, WhatsApp, and the combined ×3 WhatsApp example are untouched — the ×3 formula was confirmed to still describe a WhatsApp-messaging scenario, not cards, despite using the same 1,500-looking number that triggered this whole correction; the two are coincidentally similar-looking but unrelated figures. The themes section (`themes-section.tsx`) already had its per-card price badges removed in the prior turn, so no display there needed updating — just this one constant.

---

## 2026-11-28 — 5.15 "Sign up" is an enquiry form, not account creation

**Request:** the landing page's only real CTA was "Sign in," which makes no sense to a prospective customer who doesn't have an account yet (decision 5.8: every account is admin-provisioned, there's no self-service signup). The user wants a second path for them: either message the business on WhatsApp directly, or press a "Sign up" button that leads to a page where they describe what they need.

**Confirmed three things before building, since each shapes the implementation:**
1. Where enquiries go — chose a proper form over a bare `mailto:` link, which pushed toward a stored, admin-visible inbox rather than an untracked email.
2. Dedicated page (`/inquire`) over a popup modal — simpler, has its own URL, no overlay/focus-trap complexity to get right.
3. "Sign in" stays exactly where it already is everywhere — this is additive, not a replacement. The user was explicit: "Sign in will still be there. Add another button 'Sign Up'."

Also asked for the real WhatsApp contact number rather than assuming it was the same number just wired up for the Business API in decision 5.2/5.9's work (`+1 711-018-8106`) — confirmed it's a different, separate number: `+255709282900`. Reusing the API-sending number would have been a real mistake: that number's inbound messages aren't surfaced anywhere in this app (the webhook's POST handler still just returns 200, per decision 5.2's "stub honestly" posture), so a customer texting it would go unseen unless someone happened to check Meta's WhatsApp Manager inbox directly.

**What this is NOT:** account creation. `/inquire` doesn't touch `auth.users` or `profiles` at all — it's a lead-capture form matching the shape of every other public write in this app (`submit_rsvp`, `scan_check_in`): a new `enquiries` table (`0010_enquiries.sql`) with a plain RLS `INSERT` policy for `anon`/`authenticated` (no token or event to validate against here, so no security-definer function is needed the way `get_invite`/`scan_check_in` needed one) and `SELECT` restricted to `is_admin()`. Submissions land in `/admin/enquiries` (a new admin-only read list, linked from the admin nav); the admin follows up by whatever channel they like and, if they want to proceed, invites the person through the existing Users → Invite flow — the enquiry and the eventual account are two separate, manually-bridged steps, same as decision 5.8's existing posture that admin provisioning is a deliberate human gate, not something to automate away.

**Changes across the landing page:** `components/landing/nav.tsx`, `hero.tsx`, `final-cta.tsx`, and `footer.tsx` all gained a "Sign up" button/link pointing at `/inquire`, sitting alongside the unchanged "Sign in." The hero's stale "New to ZukaEvents? Accounts are set up by your event admin." line (written when there truly was no path for a new visitor) was rewritten to point at the new options: "New here? Sign up and tell us what you're planning — or message us on WhatsApp directly." `/inquire` itself offers both paths side by side — the form, and a "Message us on WhatsApp instead" button using the confirmed number — so a visitor who'd rather just text never has to fill in anything.

**Deliberately not built:** phone-format validation/normalization on the enquiry form's phone field (unlike `guests.phone_e164`, which runs through `normalizeTanzanianPhone`). This is an open lead from an unknown caller, not a guest the app will be sending automated messages to — the admin reads it and reaches out manually by whatever channel actually works, so over-validating a field nobody but a human will act on would have added friction for no real benefit. For the same reason, `/admin/enquiries` shows the phone as plain text rather than a generated `wa.me` link — building one from unvalidated free-text input risked silently producing a broken link, which is worse than no link at all.

---

## 2026-11-28 — 5.16 Email notification on enquiry submission

**Request:** notify `info@elmntrx.co.tz` by email whenever someone submits the `/inquire` enquiry form, rather than relying on an admin remembering to check `/admin/enquiries`.

**Choice, confirmed with the user before building (two forks):**
1. **Provider** — offered a dedicated transactional email API (Resend, the common recommendation for a Next.js/Vercel app) against using the mailbox's own SMTP. Chose SMTP via the existing cPanel-hosted `info@elmntrx.co.tz` mailbox — no new account to create, and the business already has it. Added `nodemailer` (MIT-0) rather than a provider-specific SDK, since plain SMTP is all a cPanel mailbox offers.
2. **Settings** — asked who hosts the domain's email rather than guessing a host/port; confirmed cPanel, so the instructions point at that host's "Email Accounts → Connect Devices" page for the real server name/port rather than assuming e.g. `mail.elmntrx.co.tz` would be right for every cPanel host (it usually isn't the same across different hosting providers, even though the pattern looks generic).

**Design:** `lib/email.ts`'s `sendNotificationEmail()` is deliberately best-effort — the enquiry row is already committed to the database by the time it runs (`app/inquire/actions.ts`), so a failed send only gets `console.error`'d, never surfaced to the person submitting the form or treated as the enquiry itself failing. Port 465 is treated as implicit TLS (`secure: true`), anything else (587, etc.) negotiates STARTTLS — nodemailer needs this distinguished explicitly, it doesn't infer it from the port number. `info@elmntrx.co.tz` is hardcoded as the notification recipient in `app/inquire/actions.ts` rather than an env var — it's the business's own public contact address, not a secret, same reasoning already applied to hardcoding the WhatsApp number in `inquire-form.tsx` (decision 5.15). The SMTP credentials themselves (`SMTP_HOST`/`PORT`/`USER`/`PASSWORD`) are env vars, same as every other provider credential in this project.

A follow-up request changed the notification recipient from `info@` to `notifications@elmntrx.co.tz` — the same mailbox now both sends and receives, so nothing in this flow ever needs the main inbox's password. The real credentials arrived pasted in plain text into chat; flagged to the user as exposed and recommended rotating the mailbox password once setup was confirmed working, same posture as every other live-secret paste earlier in this project (NextSMS, HudumaSMS).

---

## 2026-11-28 — 5.17 Visible WhatsApp/email contact + house style cleanup

**Request, two parts:** (1) make it obvious on the website that a visitor can reach the business directly via WhatsApp or email, not just through the `/inquire` form or a "Sign up" button; (2) remove every em dash from the website's copy.

**Contact visibility.** Asked which email to show publicly rather than assuming — `notifications@elmntrx.co.tz` (the same mailbox already wired up for enquiry notifications) was confirmed over `info@elmntrx.co.tz`, even though the name reads a little more technical, since it means checking one inbox instead of two. Added: a "Reach us directly" line in the footer (`components/landing/footer.tsx`) with live `wa.me`/`mailto:` links; the hero's microcopy now says "reach us directly on WhatsApp or by email" instead of only mentioning WhatsApp; and `/inquire`'s success state and pre-submit fallback both gained an "Email us" button alongside the existing WhatsApp one, so every path already covered for WhatsApp now also covers email.

**Em dash cleanup.** Scoped to rendered, user-facing text only — JSX strings a visitor actually reads (headings, body copy, button labels, success messages) across `components/landing/*.tsx`, `app/page.tsx`, `app/inquire/*`, and `app/login/page.tsx`. Code comments were deliberately left untouched (e.g. `icons.tsx`, `pricing-section.tsx`'s doc comment) since they're developer documentation, not "the website" the user meant — this project's own `DECISIONS.md` and comments elsewhere keep using em dashes freely, unaffected by this request. Each rewrite kept the original meaning, substituting a comma, period, or colon depending on what the sentence actually needed rather than doing a blind find-and-replace.

---

## 2026-11-28 — 5.18 Three new themes, click-to-preview modal

**Request:** more themes, more "artwork" on the theme cards, and a click-to-preview popup for each.

**Confirmed scope first** rather than guessing which of two very different asks "more themes" meant: both — new palettes *and* richer card visuals, plus explicit image placeholders on the cards.

**New palettes** (`0011_more_themes.sql`, upsert-by-name like `0003`): **Blush** (soft rose, romantic), **Midnight** (dark, formal), **Savanna** (warm terracotta, earthy) — chosen to cover real gaps the original 5 didn't (nothing dark/formal, nothing explicitly soft/romantic, nothing evoking the landscape rather than the coast or a garden). Catalog is still fixed (decision 5.6 stands, just bigger: 8 now, not 5) — these insert straight into the same `themes` table the event create/edit forms already query live, so they became selectable there with zero code changes elsewhere; only the landing page's static mirror (`themes-section.tsx`) needed updating by hand, same duplication caveat as before.

**Card artwork.** Each card's color-swatch header became a dashed-border image placeholder (new `ImageIcon`, "Your photo here") rather than a flat color block with just the theme name — reads as an actual design slot rather than a color sample, and is honest about there being no real photo yet rather than faking one in.

**Click-to-preview.** `components/landing/theme-gallery.tsx` (client) manages which theme's modal is open; `components/landing/theme-preview-card.tsx` renders a realistic invite-page mockup in that theme's exact colors (same `themeCssVars()`/`ThemeConfig` the real `/i/[token]` page uses) with demo content (Amina & Baraka's Wedding) and a genuinely generated QR code (`generateQrSvg()`, same function the real invite page calls). **Deliberately not** the real `Countdown`/`RsvpButtons` components — this is a marketing preview with no real guest or token behind it, so wiring in components that call Supabase RPCs would either silently fail or, worse, look like it did something. Static "Yes/Maybe/No" chips convey the same information without pretending to be functional. `ThemesSection` became an `async` Server Component to pre-generate all 8 QR codes once per request rather than doing it client-side (the `qrcode` package is server-only in this codebase, same constraint `/i/[token]` already has).

---

## 2026-11-28 — 5.19 Formal-invitation framing (CSS/SVG only, no stock art)

**Request:** make the theme previews visually closer to a competitor's template gallery (floral borders, real couple photos, ornate card framing) to better "attract customers."

**What's actually achievable, said plainly before building anything:** real floral photography/illustration and real couple photos need licensed assets this project doesn't have, and there's no image-generation or stock-photo access in this environment to manufacture them. Rather than fake stock art or silently skip the request, offered the honest ceiling instead: hand-built CSS/SVG "formal invitation" framing — the same zero-dependency approach already used for every icon on this site — layered onto the existing theme preview. Shown to the user before committing (screenshots of both a light theme and a dark one), per their explicit "show me first."

**`components/landing/ornaments.tsx`** (new): `OrnamentDivider` (a thin line with a small rotated-square accent, pure CSS) and `CornerFrame` (four small L-shaped corner brackets, absolutely positioned). Both read `var(--zuka-accent)` so they work across all 8 palettes without per-theme styling.

**`theme-preview-card.tsx` redesign:** the photo placeholder is now arch-topped (`border-top-left-radius`/`border-top-right-radius: 9999px` on a tall box) rather than a plain rectangle, framed with the theme's accent color — a real wedding-invitation convention achievable entirely in CSS, no art required. The couple's name is centered in the display font; an `OrnamentDivider` sits beneath it and again above the entry-pass section; `CornerFrame` brackets mark the card's own outer corners. Verified on both a light theme (Classic) and the darkest one (Midnight) to confirm the accent-colored framing holds up and stays legible either way, not just on the palette it was designed against.

**Left open:** whether to apply the same framing to the small grid-card thumbnails (currently still a flat image-placeholder block) — asked the user rather than assuming, since that's a visible style choice, not a technical one.

---

## 2026-11-28 — 5.20 Dedicated /themes page ("Our Work of Art")

**Request:** themes need their own page, not just a section on the landing page, with a button below the landing page's theme preview linking to it, labeled "Our Work of Art."

**Refactor first:** the 8-theme data array and QR-generation logic lived inline in `components/landing/themes-section.tsx`, which would have meant either duplicating all of it into the new page or importing a Server Component's internals across files. Extracted both into `lib/theme-catalog.ts` (`getThemeCatalog()`, the `GalleryTheme` type) so the landing page's teaser section and the new full page both call the same function instead of keeping two copies of the same 8 palettes in sync by hand.

**`app/themes/page.tsx`:** a full, publicly reachable page (same site chrome as the homepage — `LandingNav`, `Footer`, `WhatsAppFloat` — but not gated behind the signed-in-redirect the homepage has, same posture as `/inquire`) showing all 8 themes via the same `ThemeGallery`/click-to-preview modal already built for the landing page teaser. Ends with Sign up / See pricing CTAs so it doesn't dead-end.

**Landing page change:** `themes-section.tsx` gained an "Our Work of Art" button (`LinkButton`, secondary style) centered below the theme grid, linking to `/themes`. The nav's existing "Themes" link still scrolls to the in-page teaser (`#themes`) rather than jumping straight to the new page — the teaser-then-button pattern (see the full gallery) was judged the better flow than replacing the anchor outright, since it keeps the landing page's single-scroll narrative intact for a first-time visitor.

---

## 2026-11-28 — 5.21 Per-theme artwork gallery structure

**Request:** the user said they'll be adding hand-drawn visuals and real illustrations to showcase on `/themes`, and asked to have the gallery structure built now so dropping in real assets later is just a data change, not a rebuild.

**`lib/theme-catalog.ts`** gained an `images: string[]` field per theme (empty for all 8 right now) and a `PLACEHOLDER_IMAGE_SLOTS` constant (4). A code comment spells out the whole future workflow: drop files into `public/themes/<theme-slug>/` and list their paths in that theme's `images` array — nothing else needs to change, since the rendering side already handles both states.

**`components/landing/theme-art-tile.tsx`** (new): renders a real `<img>` when given a path, or a dashed "Coming soon" placeholder (matching the rest of the site's honesty-about-missing-artwork posture, same as the single photo-slot in `theme-preview-card.tsx`) when not. Plain `<img>`, not `next/image` — these are arbitrary future local paths the user will add, not worth wiring through `next/image`'s remote-pattern config for something this simple.

**`components/landing/theme-showcase.tsx`** (new): replaces the compact clickable-card grid on `/themes` specifically (the landing page's teaser section keeps the original `ThemeGallery` unchanged — this richer layout is for the dedicated gallery page only, not duplicated onto the homepage). Each theme gets its own row: name, accent dot, description, a "Preview full invite" button, and a grid of `ThemeArtTile`s — `Math.max(images.length, PLACEHOLDER_IMAGE_SLOTS)` slots, so a theme that eventually gets 6 real images shows all 6 rather than clipping at 4.

**Refactor:** extracted the preview-modal rendering (Escape-to-close, click-outside-to-close, the `ThemePreviewCard` itself) out of `theme-gallery.tsx` into a new shared `theme-preview-modal.tsx`, since both the landing page's `ThemeGallery` and the new `ThemeShowcase` need to open the same full-invite preview from their own, independent `openIndex` state — duplicating that logic a second time wasn't worth it for what's a dozen lines either way.

---

## 2026-11-28 — 5.22 Hover/motion polish on theme cards

**Request:** "can we make animated cards?" — asked which kind before building, since that phrase covers very different amounts of work: a flip-to-reveal 3D interaction, or subtle hover/entrance polish. Chose the latter (recommended) — tasteful, works on touch devices, no risk of looking janky.

**All pure CSS, same zero-dependency posture as every other animation on this site** (`app/globals.css`'s existing `.reveal`/`.animate-blob`/etc. pattern):
- Theme grid cards (`theme-gallery.tsx`) and real-image art tiles (`theme-art-tile.tsx`) now lift slightly with a soft shadow on hover (`hover:-translate-y-1`/`hover:scale-[1.03]` plus a shadow transition).
- The preview modal (`theme-preview-modal.tsx`) now fades+scales in (`animate-modal-pop`/`animate-modal-backdrop`, new keyframes) instead of popping in instantly — plays automatically on every open since the modal subtree is freshly mounted each time (`if (!theme) return null` unmounts it entirely when closed), no extra state needed to replay a CSS `animation` the way a `transition` would require.
- Placeholder art tiles ("Coming soon") get a slow diagonal shimmer sweep (`animate-shimmer`, a moving gradient) so the empty gallery slots read as "content's coming" rather than looking broken or abandoned.

All new keyframes added to the existing `prefers-reduced-motion: reduce` block alongside the rest.

---

## 2026-12-01 — 5.23 Split the WhatsApp number into two roles

While setting up WhatsApp Cloud API production sending (Meta Business Manager), the user registered **+255 709 282 900** (the number previously used everywhere on the public site) directly with Meta's Cloud API. A number registered with the Cloud API can no longer be used for ordinary two-way chat from a phone's WhatsApp app, so it's no longer suitable as the site's human-facing contact number.

**Decision:** the two roles are now split across two numbers:
- **+255 709 282 900** — Cloud API only, used exclusively by `lib/delivery/whatsapp.ts` to send automated invite messages. Not displayed anywhere on the site.
- **+255 766 148 900** — the site's public human-facing number, replacing the old one on the floating WhatsApp button (`whatsapp-float.tsx`), footer (`footer.tsx`), and the `/inquire` page's "message us on WhatsApp instead" link (`inquire-form.tsx`), plus README's reference. Someone can keep replying to this one from a normal phone with WhatsApp installed, same as before, just on a different number.

No code structure changed, both numbers were already hardcoded `WHATSAPP_LINK` constants (non-secret, publicly displayed, per the existing convention), so this was a value swap across the 3 components + README.

---

## 2026-12-02 — 5.24 "Send both" button on the guest list

**Request:** "lets have a button to send only normal text, whatsapp and another both text and whatsapp" — the guest list already had separate "SMS" and "WhatsApp" buttons per guest; this adds a third, "Both", to send through both channels in one click.

**Implementation:** `sendInviteBoth(eventId, guestId)` in `delivery-actions.ts` calls the existing `sendNow()` twice (once per channel), producing two independent `delivery_events` rows, exactly as if the organiser had clicked "SMS" then "WhatsApp" separately. No schema change needed, "both" is never itself stored as a channel value, each row still records its own real channel and outcome, which is what the delivery status page already expects. One channel failing (e.g. WhatsApp's `missing_config`) never prevents the other from being attempted, since `sendNow()` only throws on a missing guest, provider failures are always caught and logged, not thrown.

Added only to the guest list's per-guest row, not the delivery status page's failure-recovery buttons ("Retry" / "Try SMS" / "Try WhatsApp") — those are reacting to one channel's specific failure, where resending through a second, unrelated channel at the same time doesn't fit the same "fix this one failure" framing.

---

## 2026-12-02 — 5.25 Per-event custom invitation card image

**Request:** "lets have a feature for customers to upload a card template manually on the system." Clarified via questions: each customer uploads per-event (not an admin-curated gallery addition), the image replaces the invite card's look on the actual guest-facing page (not just a marketing preview), using sensible upload defaults.

This is new ground for the app: there was no file upload or Supabase Storage usage anywhere before this, and the real guest invite page (`/i/[token]`) only ever used theme **colors** — the photo placeholders seen earlier this session were marketing-preview-only (`theme-preview-card.tsx`, `theme-art-tile.tsx`), never rendered to a real guest. This feature sits alongside the fixed theme catalog (decision 5.6), not a reversal of it: theme colors still style everything except the header card itself, and an event with no uploaded image behaves exactly as before.

**Schema** (`0012_event_card_image.sql`): `events.card_image_path text`, nullable — a storage path, never a public URL, since the bucket is private. A new `event-cards` Supabase Storage bucket, private, 5MB limit, JPEG/PNG/WebP only (enforced both at the bucket level and again in `lib/event-card-image.ts` before upload). One object per event at `<event_id>/card`, no extension, always `upsert`-overwritten, so changing file type on a later upload never leaves an orphaned object at a different key.

**Access control, reusing what already exists:** storage RLS policies on `storage.objects` call `auth_owns_event()` (already `security definer` from `0007_roles_and_access.sql`), checking `(storage.foldername(name))[1]` as the event id — so the exact same "assigned customer or admin" rule that already governs editing an event's other fields governs uploading/replacing/removing its card image too, with zero new access-control concepts.

**The private-bucket vs. public-guest-page tension, and how it's resolved:** the uploaded image must be visible to an anonymous guest on `/i/[token]`, who has no Supabase session and can't satisfy `auth_owns_event()`. Rather than making the bucket public (which would make every event's card image guessable/enumerable by path), `get_invite()` now also returns `card_image_path`, and `app/i/[token]/data.ts` uses the **service-role** client to sign a 1-hour URL for that one specific path, generated fresh per page load. This is safe specifically because the path comes from `get_invite()`'s own `security definer` token check, a guest never supplies or chooses the path themselves, so there's no way to use this to read another event's image, it's the same "capability via the token, not via broad access" model the rest of the public invite page already relies on.

**Upload UI:** one file input + "remove current image" checkbox added to the existing `EditEventForm` (shared by `/dashboard` and `/admin`), uploading through the signed-in user's own RLS-scoped client in `updateEvent`, not the service-role client, consistent with every other write that action already makes. A thumbnail of the current image (if any) is shown via a signed URL generated server-side in each edit page.

**Display:** when `card_image_path` is set, the invite page's header becomes a full `aspect-[4/5]` image with the guest's greeting and the event name overlaid at the bottom over a gradient scrim, replacing the plain-text header. No image set → identical to before, nothing changed for existing events.

---

## 2026-12-04 — 5.26 WhatsApp fully live; Swahili language code correction

WhatsApp Cloud API sending is now live in production: permanent System User access token, the real Phone Number ID for +255 709 282 900 (now showing "Registered", not "Pending" — that cleared on its own once Business Verification, already completed earlier, was in place), the webhook configured and validated (`https://zuka.elmntrx.co.tz/api/webhooks/whatsapp`), and the real `event_invite` template (English + Swahili, 3 variables) approved by Meta as **Marketing** category (not Utility — Meta's own call on review, despite trying for Utility first to save on per-message cost).

**Bug found via the first real send, not a design decision:** `lib/delivery/whatsapp.ts`'s `WHATSAPP_LANGUAGE_CODES` map previously translated `sw` → `swa`, based on secondhand documentation (`developers.facebook.com` was unreachable from this environment when that was written, so it relied on mirrors). A real send to a Swahili-language event failed with Meta's own API error: `template name (event_invite) does not exist in swa (132001)`, the template was approved under the plain `sw` code, not `swa`. Fixed to map `sw` → `sw` directly. This is a case where a live API response is a more authoritative source than documentation cross-referenced secondhand, worth remembering if other WhatsApp language-code assumptions surface issues later (the English mapping, `en` → `en_US`, is unaffected and was confirmed working by the same real sends).

Also added this session: the "Both" send button (decision 5.24) and per-event custom card image upload (decision 5.25) — see those entries above; both shipped the same day as this WhatsApp go-live work.

---

## 2026-12-04 — 5.27 WhatsApp template's required Image header, and requiring a card image before sending

**What happened:** the second real send attempt (after fixing decision 5.26's language code bug) failed with Meta's own error `header: Format mismatch, expected IMAGE, received UNKNOWN (132012)`. The approved `event_invite` template turned out to have an **Image header** configured during template creation (not something originally planned — the design was always plain text, matching the SMS wording) — WhatsApp requires an attached image on literally every send through a template with an Image header, no way to omit it once approved.

**Decision, once this was discovered:** rather than treat it as a mistake to undo (re-editing/resubmitting the template without a header, another review wait), the user explicitly wanted WhatsApp invites to actually carry images: *"I want my invitations to have images though."* This lines up naturally with decision 5.25's per-event card image upload, already built the same day — so the fix was to make the WhatsApp send use that same uploaded image as the template's header, rather than fight the approved template's shape.

**The harder call: what happens for an event with no uploaded card image?** Asked directly rather than assumed: build a generic ZukaEvents-branded fallback placeholder image, or require a real upload first. Chosen: **require an image, no generic fallback.** An event's WhatsApp button fails immediately with a clear `missing_card_image` error (no API call even attempted, since it would fail on Meta's side anyway) until the organiser uploads a card image on that event's edit page. SMS remains fully available regardless — this only gates the WhatsApp channel specifically.

**Implementation:**
- `lib/delivery/provider.ts`: `SendMessageInput` gains `headerImageUrl?: string` (WhatsApp-only; SMS ignores it).
- `lib/delivery/whatsapp.ts`: builds a `{type: "header", parameters: [{type: "image", image: {link: headerImageUrl}}]}` component alongside the existing body component. Returns a clean `missing_header_image` error (not a malformed request to Meta) if the provider is ever called without one — defensive, since the call site is supposed to prevent this entirely.
- `lib/delivery/delivery-log.ts`: `GuestSendContext` now also carries `cardImagePath`, read from the event alongside name/language.
- `app/dashboard/events/[eventId]/guests/delivery-actions.ts`: before attempting a WhatsApp send, checks `context.cardImagePath`. None set → logs a `missing_card_image` failure and returns without calling the WhatsApp API at all. Set → generates a 5-minute signed URL from the private `event-cards` bucket (service-role client, same posture as the rest of `delivery-log.ts`, which already uses it for every `delivery_events` write) and passes it as `headerImageUrl`. Five minutes is deliberately short: Meta fetches the image once, synchronously, as part of processing the send, there's no reason for the URL to stay valid any longer than that.

No schema change needed — this reuses `events.card_image_path` from decision 5.25 as-is, the two features turned out to compose for free once the template's real shape was known.

---

## 2026-12-04 — 5.28 Personalized card image (guest name + QR baked in)

**Request:** "let's have the guest name appear on the card and the qr code as well" — asked where first, since it could mean the web invite page, the WhatsApp image, or both: the answer was both, using one shared personalized image rather than two different treatments.

**Why this needed a real rendered image, not an HTML overlay:** the web page could already "fake" personalization by overlaying the guest's name in HTML on top of the plain uploaded photo (which is what it did before this decision). WhatsApp can't do that at all, Meta just fetches a flat image URL for the header (decision 5.27), so if the name and QR are supposed to show up there too, they have to be baked into the actual pixels.

**Implementation:** a new route, `app/i/[token]/card-image/route.tsx`, using `next/og`'s `ImageResponse` (the same mechanism already powering `opengraph-image.tsx` for social-preview images, not a new dependency). For a given guest's token, it composites: the event's uploaded card photo as a full-bleed background, a bottom gradient scrim, the guest's localized greeting + event name (`lib/i18n.ts`'s existing `dict.greeting`/`dict.invitedTo`, so Swahili events render in Swahili here too, not hardcoded English), and the check-in QR code (same `/i/{token}` link as the page's own "Entry pass" section) in a small white card, bottom-left. Returns a plain 404 when the event has no uploaded image, callers fall back to their own no-image behavior rather than requesting a broken image.

**Two existing call sites now point at this one route instead of their own separate handling:**
- `app/i/[token]/page.tsx`'s hero image: now just `<img src="/i/{token}/card-image">`, replacing the old raw-photo-plus-HTML-text-overlay from decision 5.25/5.27. The HTML overlay was removed entirely rather than kept alongside the baked-in text, since showing the same greeting twice would've looked broken.
- `app/dashboard/events/[eventId]/guests/delivery-actions.ts`'s WhatsApp header: now `${inviteUrl}/card-image` (our own public URL) instead of a direct Supabase signed URL generated in that file. This is a meaningful simplification over 5.27's original approach: Meta fetches our route, which resolves the private storage object server-side via `loadInvite` (same signed-URL mechanism as the web page already used) — Meta itself never sees a Supabase URL at all, and the 5-minute-signed-URL helper that used to live in `delivery-actions.ts` was deleted as dead code.

**New small helper**: `lib/qr.ts` gained `generateQrDataUrl()` (PNG data URL via the same `qrcode` package, not a new dependency) alongside the existing `generateQrSvg()` — Satori (what `ImageResponse` renders through) needs a raster `<img>` source, not inline SVG markup, for the QR to show up correctly in the composited PNG.

---

## 2026-12-04 — 5.29 Configurable name/QR placement + font picker

**What prompted this**: the first real card uploaded was an actual designed wedding invitation (ornate floral border, a photo, calligraphy headings, a specific blank underlined line for the guest's name/title). Decision 5.28's fixed bottom-left greeting block landed right on top of that design in a plain sans-serif font, looking completely out of place, and the design already had its own dedicated spot for a name that 5.28 didn't use at all. Screenshot feedback: "I would like only the name to be on this position and the fonts should be aesthetic like the photo itself... Is it possible that we have a place holder and sizing as well as fonts section during creating this cards."

**Scope, asked rather than assumed, since this could mean several very different builds**: (1) how to position things — a numeric-fields form, or drag directly on a live preview; chose drag-and-drop, since every uploaded design puts its blank spot somewhere different and dragging is the only way to actually see it land in the right place. (2) fonts — one fixed font, or a curated picker; chose a curated set of 5 elegant Google Fonts (Great Vibes, Dancing Script, Playfair Display, Cormorant Garamond, EB Garamond — script and serif options, suited to invitations) plus a color picker. (3) whether the QR code also gets configurable placement, not just the name; chose yes, since a design's blank space for a QR is just as design-specific as the name's.

**Also dropped per the explicit request**: the event name and "invited to" text that 5.28 baked in are gone entirely — "only the name," full stop. A real invitation design already has the event's own name in its own artwork; repeating it as overlay text was redundant and was exactly what looked wrong in the screenshot.

**Data model**: `events.card_layout` (jsonb; `0013_event_card_layout.sql`, `get_invite()` extended again — same drop-then-recreate as 0012, Postgres still won't `CREATE OR REPLACE` a changed return shape). Shape in `lib/card-layout.ts`: `{ name: { xPct, yPct, fontSize, font, color }, qr: { xPct, yPct, size } }`. x/yPct are each element's CENTER point as a percentage of the card's canonical 1080×1350 render size, so one saved layout scales correctly whether it's rendered full-size or in the editor's smaller preview. `parseCardLayout()` does double duty as both the defensive jsonb parser (same field-by-field fallback pattern as `lib/theme.ts`'s `parseThemeConfig`) and the write-side validator in the `updateCardLayout` action — every field it returns is already clamped to a sane range, so there's no separate validation step.

**Fonts are bundled, not fetched at render time**: 5 TTFs downloaded once into `assets/fonts/` (not `public/` — nothing requests these over HTTP, `lib/card-fonts.ts` only ever reads them from disk, server-side, for Satori/`next/og` to embed). A dependency on Google Fonts' CDN being up and fast on every single card-image request (every guest, every page load) wasn't worth it for 5 small static files.

**Rendering logic extracted to be shared, not duplicated**: `lib/card-image-render.tsx`'s `renderCardImage()` is called by both `app/i/[token]/card-image` (the real thing — a guest's real name, the saved layout) and the new authenticated preview route `app/dashboard/events/[eventId]/card-layout/preview` (the editor's "Preview real render" button — a placeholder "Guest Name", an as-yet-*unsaved* layout passed via the query string). One rendering function means the editor's "real" preview can never drift from what a guest actually receives.

**The editor's preview route needed its own ownership check, not `requireEvent()`**: that helper calls `next/navigation`'s `notFound()`, which only works inside page/layout rendering, not a Route Handler. The preview route instead just selects the event through the caller's own RLS-scoped client and returns a plain 404 `Response` on no row — relying on `auth_owns_event()` (already true for admins, same function from 0007) rather than any new access-control concept.

**Two-tier preview in the editor itself**: dragging updates a CSS-positioned overlay instantly (using `next/font/google`-loaded versions of the same 5 font families, self-hosted at build time — avoids both an external Google Fonts request and Next's `no-page-custom-font` lint warning a plain `<link>` tag would've triggered). This is a close approximation, not pixel-exact, so a "Preview real render" button separately fetches the authenticated preview route and shows the literal PNG a guest would get, before the organiser commits to "Save placement." Chose this over auto-regenerating the real render on every drag frame — far more responsive, and the approximation is close enough (same font files) that most of the time the "real" preview just confirms what dragging already showed.

**Admin reuses the dashboard's editor and action, not a duplicate**: `app/admin/events/[eventId]/card-layout/page.tsx` imports the same `CardLayoutEditor` and `updateCardLayout` from the dashboard module, same established pattern as the edit-event form/action. Its "Preview real render" button calls the one shared `/dashboard/.../preview` route even when rendered under `/admin` — there's only one preview route, authorized by `auth_owns_event()` rather than by which URL prefix the request came through.

---

## 2026-12-04 — 5.30 Decorative themed card for events with no uploaded photo

**Two follow-up requests on the same screenshot**: "let's do the same for other themes too" and "lets remove this navigation arrows from the card." The second was unambiguous — `NavArrows` (a generic browser back/forward control, used across the dashboard/admin/scan layouts for a reason) was also being rendered at the top of the public `/i/[token]` guest page, sitting right above the personalized invitation card and looking out of place there; removed from that one page only (`app/i/[token]/page.tsx`), left in place everywhere else it's used.

**The first needed a clarifying question**, since "other themes" could reasonably mean two very different things: (a) just going and configuring 5.29's drag editor on the organiser's *other events* (no new code, an operational step), or (b) giving the 8 fixed color-palette themes (decision 5.6) their own decorative default card, for events that pick a theme instead of uploading a photo — which today still got the old plain-text header. Answer: **both**, including (b).

**What (b) means concretely**: every event now gets a *real, personalized card image* either way —
- **Has an uploaded photo**: unchanged from 5.29 — that photo, with the guest's name and QR positioned via the drag-and-drop editor.
- **No uploaded photo**: a new decorative card (`renderThemedCardImage()` in `lib/card-image-render.tsx`) using the event's own theme colors — a corner frame and an ornament-divider, the same visual language as the marketing site's `theme-preview-card.tsx`/`ornaments.tsx`, ported from Tailwind classes and CSS custom properties (which Satori, what `next/og`'s `ImageResponse` renders through, doesn't resolve) to literal inline styles and hex colors. Unlike the photo case, this one **does** show the event name (set in the elegant `Playfair Display` font) — a photo-based card's artwork already carries the event's own name, so 5.29 deliberately dropped it there; a theme-colored card has no artwork of its own, so nothing else on the image would otherwise convey it. The guest's name renders below an ornament divider in `EB Garamond`, and the QR sits in a white box near the bottom, unconfigurable (no per-event drag editor for this path — a solid color palette doesn't have an unpredictable blank spot the way an uploaded photo does, so one well-designed fixed layout works for every event using it).

**Removed as dead weight once every event has *some* card image**: `app/i/[token]/page.tsx`'s hero no longer branches on `invite.cardImageUrl` — it's unconditionally `<img src="/i/{token}/card-image">` now, the plain-text `<header>` fallback is gone. More importantly, `delivery-actions.ts`'s `missing_card_image` block (5.27's "require an image, no generic fallback" stance) is gone too: that was a reasonable rule when the only alternative to a real uploaded photo was nothing at all, but now there's always a real, personalized image to send, a decorative themed one when there's no photo. **This means WhatsApp sending now works for every event**, not just ones with a custom upload, closing a real gap 5.27 had deliberately left open.

Verified by temporarily wiring a throwaway debug route to call `renderThemedCardImage()` directly with fixed test data (bypassing the database, which this sandbox has no real instance of) and inspecting the resulting PNG — corners, divider, both fonts, and the QR all rendered correctly against the Classic theme's palette before this was shipped. The debug route was deleted before committing, nothing from it is in the final diff.

---

## 2026-12-07 — 5.31 Customer dashboard thumbnails

**Request:** "let's improve the home dashboard for zuka." Asked what "improve" meant before building anything, since `/dashboard`'s event list (name, date, status badge, nothing else) could reasonably be improved with new live stats per card, pure visual polish, or both. Chosen: visual polish only, with a preview shown before committing, plus "add the missing images whenever necessary."

**Change:** each event card in `/dashboard`'s list now shows a small thumbnail — the event's uploaded card photo (a signed URL, same `EVENT_CARDS_BUCKET` pattern used everywhere else this project reads that bucket) when there is one, or a theme-colored initial letter (new `components/ui/event-thumbnail.tsx`) when there isn't, rather than no visual at all. Deliberately **not** the full `renderThemedCardImage()`/`ImageResponse` treatment from 5.30 — that's a real, server-rendered PNG meant for one personalized guest-facing card; generating one per row in a list for every event just to show a thumbnail would be wasteful for something this small, and a list of an organiser's own events has no "guest" to personalize for anyway. Cards also gained the same hover-lift treatment already shipped on `/themes` (decision 5.22).

**Verified without a live Supabase project** (same sandbox limitation noted throughout this project): a throwaway page rendering the same card markup against hardcoded mock events (varying themes, one with an external test image, three without) was screenshotted via Playwright and sent to the user as a preview before wiring the real data fetch — per their explicit "show me a preview first." Deleted before committing, same posture as 5.30's debug route.

---

## 2026-12-07 — 5.32 Admin can delete a closed event

**Request:** "admin should be able to delete events that have already been completed. Also, this should delete the data in Supabase as well." Decision 5.8 (2026-10-10) had already named "deletion is admin-only" as the chosen default, but nothing was ever built for it — `events_delete` (`0007_roles_and_access.sql`, `for delete using (is_admin())`) existed in RLS with no UI or action calling it.

**Confirmed two things before building**, since a permanent, cascading delete is exactly the kind of action worth checking scope on rather than guessing: (1) restrict to **closed** events only, matching exactly what was asked, rather than letting an admin delete a live or draft event too; (2) require **typing the event's exact name** to confirm, not a plain yes/no dialog — the standard pattern for a destructive action this size (every guest, RSVP, and check-in record on the event, gone with no undo).

**What "delete the data in Supabase as well" already was, and wasn't:** every table keyed to `event_id` (`guests`, `event_assignments`, `delivery_events`, `check_ins`, `scanner_codes`, `scanner_sessions`) already has `on delete cascade` foreign keys, set as far back as `0001_init.sql` and `0007_roles_and_access.sql` — a single `DELETE FROM events WHERE id = ...` was already enough to clear all of that relational data; this request didn't need new cascade logic for Postgres's own tables. What it actually needed: the uploaded card image in **Supabase Storage** (`event-cards` bucket, decision 5.25) does *not* live in that relational graph — `storage.objects` isn't touched by a Postgres foreign-key cascade on `events` — so without an explicit step, deleting an event would have silently left its photo behind in Storage forever. `deleteEvent()` (`app/admin/events/actions.ts`) now removes that object first (best-effort — a failed removal doesn't block the event delete the admin already confirmed, an orphaned file costs nothing) before deleting the row.

**Implementation:** `deleteEvent(eventId)` re-checks both the admin role (`requireRole`, defense-in-depth alongside RLS) and the event's `status === "closed"` server-side — never trusting that the button was only rendered under the right conditions, since a resourceful client could call the action directly otherwise. `DeleteEventButton` (`app/admin/events/[eventId]/delete-event-button.tsx`) only renders when `event.status === "closed"`, and its confirmation modal keeps the real delete button disabled until the typed text matches the event name exactly. No new dependency — plain React state for the modal, not a UI library.

---

## 2026-12-18 — 5.33 Privacy policy page (unblocking Meta's "go Live" + Official Business Account request)

**What prompted this:** chasing why received WhatsApp messages show the raw phone number in the chat header instead of "Zuka Events" led to Meta's **Official Business Account** verification (the mechanism that actually changes that display), which in turn required the app to go "Live" in Meta's dashboard first — blocked with **"Invalid Privacy Policy URL... You must provide a valid Privacy Policy URL in order to take your app Live."** This app never had one; App Settings → Basic's privacy policy field had been explicitly left blank in an earlier session (decision/advice: "not needed for your use case," true at the time, since nothing required going Live yet).

**Built `/privacy`**, a real, accurate policy page (not boilerplate text), describing what this specific app actually does: what's collected (account info for admin/customer/scanner roles; guest/event details entered by an organiser; guest-submitted RSVP and check-in data; the `/inquire` enquiry form's fields), why, and the real sub-processor list (Supabase, Meta's WhatsApp Business Platform, HudumaSMS, the SMTP mailbox, Vercel), plus the data-deletion capability decision 5.32 just added (an admin can permanently delete a closed event and everything tied to it). Linked from the footer (`components/landing/footer.tsx`), same public-page treatment as `/themes`/`/inquire` (`LandingNav`/`Footer`/`WhatsAppFloat`, not gated behind the signed-in redirect).

**Flagged to the user, not silently assumed:** this is drafted from the app's actual technical behavior, which is accurate, but it is not legal advice, and wasn't checked against Tanzania's Personal Data Protection Act 2022 or any other jurisdiction's specific requirements — worth a real legal review before leaning on it for Meta's Official Business Account review or otherwise, same posture as the WhatsApp template category question (decision 5.26) this project has already declined to decide on the user's behalf.
