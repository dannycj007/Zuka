-- 3 additional fixed themes, on top of the 5 from
-- 0003_public_invite_access.sql (decision 5.6: a fixed catalog, no
-- designer in v1 — still true here, just a bigger catalog). Upsert by
-- name, same as 0003, so this is safe to re-run.
--
-- Chosen to cover gaps the original 5 didn't: a soft romantic palette
-- (Blush, weddings), a dark formal one (Midnight, galas/milestone
-- birthdays/corporate), and a warm earthy one evoking the landscape
-- rather than the coast or a garden (Savanna).
--
-- Mirrored as static display data in
-- components/landing/themes-section.tsx — see that file's comment on
-- why it's not a live query, and keep both in sync if either changes.

insert into themes (name, config) values
  ('Blush',    '{"colors":{"background":"#FDF2F4","foreground":"#4A1F28","card":"#FFFFFF","cardForeground":"#4A1F28","accent":"#D4698A","accentForeground":"#FFFFFF","muted":"#8C6670"}}'),
  ('Midnight', '{"colors":{"background":"#121212","foreground":"#F0F0F0","card":"#1E1E1E","cardForeground":"#F0F0F0","accent":"#B08D57","accentForeground":"#121212","muted":"#A8A8A8"}}'),
  ('Savanna',  '{"colors":{"background":"#FBF3E7","foreground":"#3E2A1A","card":"#FFFFFF","cardForeground":"#3E2A1A","accent":"#C76B2A","accentForeground":"#FFFFFF","muted":"#8A6F58"}}')
on conflict (name) do update set config = excluded.config;
