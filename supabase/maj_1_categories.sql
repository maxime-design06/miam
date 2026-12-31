-- ============================================================
-- MIAM - Mise à jour 1/3 : catégories et tags
-- ============================================================
-- À exécuter dans Supabase > SQL Editor > New query > Run
--
-- Ce script :
--  1. crée les catégories "Repas", "Boissons" et "Produits ménagers"
--  2. fusionne les catégories "Déjeuner" et "Dîner" dans "Repas"
--     (toutes les recettes concernées passent dans "Repas")
--  3. fait pareil pour les tags "Déjeuner" et "Dîner" : ils sont
--     fusionnés dans un seul tag "Repas"
--
-- Il peut être exécuté plusieurs fois sans risque.
-- ============================================================

-- 1. Nouvelles catégories
insert into categories (name, slug) values ('Repas', 'repas') on conflict do nothing;
insert into categories (name, slug) values ('Boissons', 'boissons') on conflict do nothing;
insert into categories (name, slug) values ('Produits ménagers', 'produits-menagers') on conflict do nothing;

-- 2. Catégories Déjeuner / Dîner -> Repas
insert into recipe_categories (recipe_id, category_id)
select distinct rc.recipe_id,
       (select id from categories where slug = 'repas' or lower(name) = 'repas' limit 1)
from recipe_categories rc
join categories c on c.id = rc.category_id
where c.slug in ('dejeuner', 'diner')
   or lower(c.name) in ('déjeuner', 'dejeuner', 'dîner', 'diner')
on conflict do nothing;

delete from categories
where slug in ('dejeuner', 'diner')
   or lower(name) in ('déjeuner', 'dejeuner', 'dîner', 'diner');

-- 3. Tags Déjeuner / Dîner -> Repas
insert into tags (name, slug) values ('Repas', 'repas') on conflict do nothing;

insert into recipe_tags (recipe_id, tag_id)
select distinct rt.recipe_id,
       (select id from tags where slug = 'repas' or lower(name) = 'repas' limit 1)
from recipe_tags rt
join tags t on t.id = rt.tag_id
where t.slug in ('dejeuner', 'diner')
   or lower(t.name) in ('déjeuner', 'dejeuner', 'dîner', 'diner')
on conflict do nothing;

delete from tags
where slug in ('dejeuner', 'diner')
   or lower(name) in ('déjeuner', 'dejeuner', 'dîner', 'diner');
