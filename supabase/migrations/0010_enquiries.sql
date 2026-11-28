-- Public "sign up" enquiry form (/inquire). There's still no self-service
-- account creation (decision 5.8) — this table is a lead inbox, not a
-- signup flow. A prospective customer without an account fills this in
-- (or messages the business on WhatsApp directly instead, handled
-- entirely client-side via a wa.me link, nothing to store for that path);
-- the admin reviews submissions in /admin/enquiries and, if they want to
-- proceed, invites them through the existing Users -> Invite flow.
--
-- Public INSERT, admin-only SELECT — the mirror image of every other
-- public-facing write in this app (submit_rsvp, scan_check_in): here
-- there's no token/event to validate against, so a plain RLS policy
-- does the job instead of a security-definer function.

create table enquiries (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  event_type text,
  message text not null,
  created_at timestamptz not null default now()
);

alter table enquiries enable row level security;

create policy enquiries_insert_public on enquiries
  for insert to anon, authenticated with check (true);

create policy enquiries_select_admin on enquiries
  for select using (is_admin());
