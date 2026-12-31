-- ============================================================
-- MIAM - Mise à jour 3/3 : recherche tolérante aux fautes
-- ============================================================
-- À exécuter dans Supabase > SQL Editor > New query > Run
--
-- Crée la fonction de recherche utilisée par le site :
--  - ignore les accents et les majuscules
--  - tolère les fautes de frappe et d'orthographe ("tomtae", "pouelt")
--  - cherche dans les titres, ingrédients, tags, catégories et descriptions
--  - plusieurs mots = la recette doit tous les contenir ("poulet curry")
-- ============================================================

create extension if not exists unaccent with schema extensions;
create extension if not exists fuzzystrmatch with schema extensions;

create or replace function search_recipes(search_term text)
returns table (result_id uuid, relevance real)
language sql
stable
set search_path = public, extensions
as $$
  with q as (
    select distinct w as word, regexp_replace(w, '[sx]$', '') as stem
    from regexp_split_to_table(lower(unaccent(coalesce(search_term, ''))), '[^a-z0-9]+') as w
    where length(w) >= 2
      and w not in ('de', 'du', 'des', 'la', 'le', 'les', 'un', 'une', 'au', 'aux', 'et', 'en', 'sur', 'avec', 'sans', 'pour')
  ),
  qcount as (
    select count(*) as n from q
  ),
  docs as (
    select r.id as rid, 'title'::text as field, 1.0::real as weight, w as word, regexp_replace(w, '[sx]$', '') as stem
    from recipes r, regexp_split_to_table(lower(unaccent(r.title)), '[^a-z0-9]+') as w
    where w <> ''
    union all
    select i.recipe_id, 'ingredient', 0.95::real, w, regexp_replace(w, '[sx]$', '')
    from ingredients i, regexp_split_to_table(lower(unaccent(i.name)), '[^a-z0-9]+') as w
    where w <> ''
    union all
    select rt.recipe_id, 'tag', 0.85::real, w, regexp_replace(w, '[sx]$', '')
    from recipe_tags rt
    join tags t on t.id = rt.tag_id,
         regexp_split_to_table(lower(unaccent(t.name)), '[^a-z0-9]+') as w
    where w <> ''
    union all
    select rc.recipe_id, 'category', 0.85::real, w, regexp_replace(w, '[sx]$', '')
    from recipe_categories rc
    join categories c on c.id = rc.category_id,
         regexp_split_to_table(lower(unaccent(c.name)), '[^a-z0-9]+') as w
    where w <> ''
    union all
    select r.id, 'description', 0.6::real, w, regexp_replace(w, '[sx]$', '')
    from recipes r, regexp_split_to_table(lower(unaccent(coalesce(r.description, ''))), '[^a-z0-9]+') as w
    where w <> ''
  ),
  scored as (
    select d.rid, q.word,
      max(
        d.weight * (
          case
            when d.word = q.word then 1.0
            when length(q.word) >= 3 and d.word like q.word || '%' then 0.9
            when length(q.word) >= 4 and strpos(d.word, q.word) > 0 then 0.8
            when d.field <> 'description'
                 and length(q.stem) >= 3
                 and left(d.stem, 1) = left(q.stem, 1)
                 and abs(length(d.stem) - length(q.stem)) <= 2
                 and levenshtein(d.stem, q.stem) <=
                     (case when length(q.stem) <= 4 then 1 when length(q.stem) <= 7 then 2 else 3 end)
              then 1.0 - levenshtein(d.stem, q.stem)::real / greatest(length(d.stem), length(q.stem))
            else 0
          end
        )
      ) as s
    from q
    cross join docs d
    group by d.rid, q.word
  )
  select sc.rid as result_id, avg(sc.s)::real as relevance
  from scored sc
  where sc.s >= 0.5
  group by sc.rid
  having count(*) = (select n from qcount) and (select n from qcount) > 0
  order by relevance desc
  limit 300
$$;

grant execute on function search_recipes(text) to anon, authenticated;
