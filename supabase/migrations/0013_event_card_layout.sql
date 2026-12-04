-- Configurable name/QR placement on the per-event card image (2026-12-04
-- feature request): a real uploaded invitation design has its own
-- artwork and a specific blank spot meant for a guest's name — the
-- fixed bottom-left greeting block from decision 5.28 didn't fit real
-- designs at all. This lets the organiser drag the name and QR code to
-- the right spot for their own design and pick a font, stored as a
-- small jsonb blob per event (shape: lib/card-layout.ts's CardLayout).

alter table events add column if not exists card_layout jsonb;

-- GET_INVITE: return card_layout too ---------------------------------------
-- Same drop-then-recreate as 0012 (decision 5.26's lesson: Postgres
-- rejects CREATE OR REPLACE when the return columns change).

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
  card_image_path text,
  card_layout jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select
    g.id, g.full_name, g.salutation, g.category, g.table_label, g.seats_allotted, g.rsvp_status,
    e.id, e.name, e.event_type, e.starts_at, e.venue_name, e.venue_address, e.venue_lat, e.venue_lng, e.language,
    t.config, e.card_image_path, e.card_layout
  from guests g
  join events e on e.id = g.event_id
  left join themes t on t.id = e.theme_id
  where g.invite_token = p_token;
$$;

revoke all on function get_invite(text) from public;
grant execute on function get_invite(text) to anon, authenticated;
