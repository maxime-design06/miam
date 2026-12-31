import { createClient } from "@/lib/supabase/server";

export interface WeeklyEntry {
  id: string;
  recipeId: string | null;
  title: string;
  slug: string | null;
  imageUrl: string | null;
  isCustom: boolean;
  isCooked: boolean;
  isEaten: boolean;
  hasLeftovers: boolean;
  /** Lien vers une recette externe (site web, réseau social...) */
  linkUrl: string | null;
  description: string | null;
  /** 1 = lundi ... 7 = dimanche, null = pas de jour précis */
  dayOfWeek: number | null;
}

type ExtrasRow = {
  weekly_id: string;
  link_url: string | null;
  image_url: string | null;
  description: string | null;
  day_of_week: number | null;
};

type WeeklyRow = {
  id: string;
  recipe_id: string | null;
  custom_title: string | null;
  is_cooked: boolean;
  is_eaten: boolean;
  has_leftovers: boolean;
  recipes: { title: string; slug: string; image_url: string | null } | { title: string; slug: string; image_url: string | null }[] | null;
};

/**
 * Récupère la liste des recettes ajoutées pour la semaine en cours,
 * avec leur statut (cuisinée, mangée, restes). Certaines entrées
 * peuvent être du simple texte libre, sans fiche recette liée.
 */
export async function getWeeklyList(): Promise<WeeklyEntry[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("weekly_recipes")
    .select(
      "id, recipe_id, custom_title, is_cooked, is_eaten, has_leftovers, recipes ( title, slug, image_url )"
    )
    .order("added_at", { ascending: true });

  if (error) {
    console.error("Erreur lors de la récupération de la liste de la semaine :", error.message);
    return [];
  }

  // Informations optionnelles (lien, photo, description, jour). Si la table
  // n'existe pas encore (script SQL pas exécuté), on affiche la liste sans.
  const extrasById = new Map<string, ExtrasRow>();
  const { data: extras, error: extrasError } = await supabase
    .from("weekly_entry_extras")
    .select("weekly_id, link_url, image_url, description, day_of_week");
  if (extrasError) {
    console.error("Informations complémentaires de la semaine indisponibles :", extrasError.message);
  }
  for (const row of (extras as ExtrasRow[] | null) ?? []) {
    extrasById.set(row.weekly_id, row);
  }

  const entries = ((data as WeeklyRow[]) ?? []).map((row) => {
    const recipe = Array.isArray(row.recipes) ? row.recipes[0] : row.recipes;
    const extra = extrasById.get(row.id);
    return {
      id: row.id,
      recipeId: row.recipe_id,
      title: recipe?.title ?? row.custom_title ?? "Sans titre",
      slug: recipe?.slug ?? null,
      imageUrl: recipe?.image_url ?? extra?.image_url ?? null,
      isCustom: !row.recipe_id,
      isCooked: row.is_cooked,
      isEaten: row.is_eaten,
      hasLeftovers: row.has_leftovers,
      linkUrl: extra?.link_url ?? null,
      description: extra?.description ?? null,
      dayOfWeek: extra?.day_of_week ?? null,
    };
  });

  // Triées par jour de la semaine (celles sans jour à la fin), puis par
  // ordre d'ajout (la requête est déjà triée par date d'ajout).
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      const dayA = a.entry.dayOfWeek ?? 99;
      const dayB = b.entry.dayOfWeek ?? 99;
      return dayA - dayB || a.index - b.index;
    })
    .map(({ entry }) => entry);
}

/**
 * Renvoie l'entrée de la liste de la semaine pour cette recette,
 * si elle y a déjà été ajoutée (utile pour afficher le bon bouton
 * sur la fiche recette).
 */
export async function getWeeklyEntryForRecipe(recipeId: string): Promise<{ id: string } | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("weekly_recipes")
    .select("id")
    .eq("recipe_id", recipeId)
    .maybeSingle();
  return data ?? null;
}
