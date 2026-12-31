-- ============================================================
-- MIAM - Mise à jour 2/3 : page "Cette semaine"
-- ============================================================
-- À exécuter dans Supabase > SQL Editor > New query > Run
--
-- Ajoute les informations optionnelles d'une entrée de la semaine :
-- lien vers une recette externe, photo, petite description et jour
-- de la semaine (1 = lundi ... 7 = dimanche).
--
-- Une table à part est utilisée (plutôt que de modifier la table
-- existante) pour éviter les problèmes de droits rencontrés avant.
-- ============================================================

create table if not exists weekly_entry_extras (
  weekly_id uuid primary key,
  link_url text,
  image_url text,
  description text,
  day_of_week smallint check (day_of_week between 1 and 7)
);

alter table weekly_entry_extras enable row level security;

drop policy if exists "Lecture publique" on weekly_entry_extras;
drop policy if exists "Écriture connecté" on weekly_entry_extras;
drop policy if exists "Modification connectée" on weekly_entry_extras;
drop policy if exists "Suppression connectée" on weekly_entry_extras;

create policy "Lecture publique" on weekly_entry_extras for select using (true);
create policy "Écriture connecté" on weekly_entry_extras for insert to authenticated with check (true);
create policy "Modification connectée" on weekly_entry_extras for update to authenticated using (true);
create policy "Suppression connectée" on weekly_entry_extras for delete to authenticated using (true);
