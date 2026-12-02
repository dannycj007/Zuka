-- Per-event custom invitation card image (2026-12-02 feature request):
-- lets the assigned customer (or admin) upload their own image to use as
-- the guest-facing invite card, instead of relying solely on the fixed
-- theme catalog (decision 5.6). Theme colors still apply to the rest of
-- the invite page (details/RSVP/entry pass sections) — only the top
-- "card" area swaps to the uploaded image when one is set.

alter table events add column if not exists card_image_path text;

-- STORAGE BUCKET -----------------------------------------------------------
-- Private (not public): a guest can only ever see this image via a
-- short-lived signed URL generated server-side in app/i/[token]/data.ts,
-- AFTER get_invite() has already validated their token. There's no path
-- to the image that bypasses the token check, even though the object
-- itself isn't secret content.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'event-cards',
  'event-cards',
  false,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- RLS: STORAGE.OBJECTS -------------------------------------------------
-- Objects are stored at "<event_id>/card" (no extension — see the upload
-- action for why). auth_owns_event() is already SECURITY DEFINER (see
-- 0007_roles_and_access.sql), so it's safe to call from a storage policy
-- without recursing into events/event_assignments RLS.

drop policy if exists event_cards_select on storage.objects;
create policy event_cards_select on storage.objects
  for select
  using (
    bucket_id = 'event-cards'
    and auth_owns_event((storage.foldername(name))[1]::uuid)
  );

drop policy if exists event_cards_insert on storage.objects;
create policy event_cards_insert on storage.objects
  for insert
  with check (
    bucket_id = 'event-cards'
    and auth_owns_event((storage.foldername(name))[1]::uuid)
  );

drop policy if exists event_cards_update on storage.objects;
create policy event_cards_update on storage.objects
  for update
  using (
    bucket_id = 'event-cards'
    and auth_owns_event((storage.foldername(name))[1]::uuid)
  )
  with check (
    bucket_id = 'event-cards'
    and auth_owns_event((storage.foldername(name))[1]::uuid)
  );

drop policy if exists event_cards_delete on storage.objects;
create policy event_cards_delete on storage.objects
  for delete
  using (
    bucket_id = 'event-cards'
    and auth_owns_event((storage.foldername(name))[1]::uuid)
  );

-- GET_INVITE: return the card image path too ------------------------------
-- Same function as 0003_public_invite_access.sql, extended with one
-- field. The public invite page turns this into a signed URL itself
-- (service-role client, short expiry) — this function never returns a
-- usable URL directly, just the path, since it runs as the unprivileged
-- anon/authenticated caller and has no storage-signing capability itself.
--
-- Postgres won't let CREATE OR REPLACE change a function's return columns
-- (the new card_image_path output), so the old signature has to be
-- dropped first.

drop function if exists get_invite(text);

create or replace function get_invite(p_token text)
returns table (
  guest_id uuid,
  full_name text,
  salutation text,
  category text,
  table_label text,
  seats_allotted int,
  rsvp_status text,
  event_id uuid,
  event_name text,
  event_type text,
  starts_at timestamptz,
  venue_name text,
  venue_address text,
  venue_lat double precision,
  venue_lng double precision,
  language text,
  theme_config jsonb,
  card_image_path text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    g.id, g.full_name, g.salutation, g.category, g.table_label, g.seats_allotted, g.rsvp_status,
    e.id, e.name, e.event_type, e.starts_at, e.venue_name, e.venue_address, e.venue_lat, e.venue_lng, e.language,
    t.config, e.card_image_path
  from guests g
  join events e on e.id = g.event_id
  left join themes t on t.id = e.theme_id
  where g.invite_token = p_token;
$$;

revoke all on function get_invite(text) from public;
grant execute on function get_invite(text) to anon, authenticated;
