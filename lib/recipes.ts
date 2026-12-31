import { createClient } from "@/lib/supabase/server";
import type { Difficulty, Recipe } from "@/types/recipe";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Next.js signale certains cas internes (page qui doit rester dynamique,
 * redirection...) en levant une erreur spéciale. Un try/catch ne doit
 * jamais l'avaler : on la relance telle quelle.
 */
function rethrowNextInternalError(err: unknown) {
  const digest = (err as { digest?: unknown } | null)?.digest;
  if (typeof digest === "string" && (digest === "DYNAMIC_SERVER_USAGE" || digest.startsWith("NEXT_"))) {
    throw err;
  }
}


// Couleur d'accent attribuée selon la catégorie (cohérent avec la charte MIAM)
const categoryAccent: Record<string, Recipe["accentColor"]> = {
  Entrées: "papaya",
  Plats: "pulp",
  Desserts: "mango",
  Rapide: "kiwi",
  Repas: "pulp",
  Boissons: "leaf",
  "Produits ménagers": "honey",
};

type RecipeRow = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  servings: number | null;
  difficulty: Difficulty | null;
};

type CategoryLinkRow = {
  recipe_id: string;
  categories: { name: string } | { name: string }[] | null;
};

/**
 * Indique si la personne qui consulte la page est connectée
 * (donc autorisée à voir les boutons d'administration).
 */
export async function isLoggedIn(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return Boolean(data.user);
}

export interface RecipeSectionData {
  title: string;
  ingredients: { name: string; quantity: number | null; unit: string | null }[];
  steps: { description: string }[];
}

export interface RecipeEditData {
  id: string;
  title: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  sourceUrl: string | null;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  difficulty: string;
  categoryId: string | null;
  tagIds: string[];
  sections: RecipeSectionData[];
  tips: { tip: string }[];
}

type SectionRow = { id: string; title: string; display_order: number };
type IngredientRow = {
  id: string;
  section_id: string | null;
  name: string;
  quantity: number | null;
  unit: string | null;
};
type StepRow = { id: string; section_id: string | null; step_number: number; description: string };

/**
 * Récupère les parties d'une recette (base, garniture, etc.), avec
 * leurs ingrédients et étapes regroupés. Les recettes créées avant
 * cette fonctionnalité n'ont aucune ligne dans recipe_sections : dans
 * ce cas, on regroupe tout dans une partie implicite sans titre, pour
 * que rien ne se perde.
 */
async function fetchRecipeSections(supabase: SupabaseServerClient, recipeId: string) {
  const [{ data: sectionRows }, { data: ingredientRows }, { data: stepRows }] = await Promise.all([
    supabase
      .from("recipe_sections")
      .select("id, title, display_order")
      .eq("recipe_id", recipeId)
      .order("display_order"),
    supabase
      .from("ingredients")
      .select("id, section_id, name, quantity, unit")
      .eq("recipe_id", recipeId)
      .order("display_order"),
    supabase
      .from("steps")
      .select("id, section_id, step_number, description")
      .eq("recipe_id", recipeId)
      .order("step_number"),
  ]);

  const sections = (sectionRows as SectionRow[]) ?? [];
  const ingredients = (ingredientRows as IngredientRow[]) ?? [];
  const steps = (stepRows as StepRow[]) ?? [];

  if (sections.length === 0) {
    return [
      {
        id: null as string | null,
        title: "",
        ingredients: ingredients.map((i) => ({
          id: i.id,
          name: i.name,
          quantity: i.quantity,
          unit: i.unit,
        })),
        steps: steps.map((s) => ({ id: s.id, stepNumber: s.step_number, description: s.description })),
      },
    ];
  }

  return sections.map((section) => ({
    id: section.id as string | null,
    title: section.title,
    ingredients: ingredients
      .filter((i) => i.section_id === section.id)
      .map((i) => ({ id: i.id, name: i.name, quantity: i.quantity, unit: i.unit })),
    steps: steps
      .filter((s) => s.section_id === section.id)
      .map((s) => ({ id: s.id, stepNumber: s.step_number, description: s.description })),
  }));
}

/**
 * Récupère une recette avec toutes ses données modifiables,
 * pour préremplir le formulaire d'édition dans l'administration.
 */
export async function getRecipeForAdmin(id: string): Promise<RecipeEditData | null> {
  const supabase = await createClient();

  const { data: recipe, error } = await supabase
    .from("recipes")
    .select(
      "id, title, slug, description, image_url, source_url, prep_time_minutes, cook_time_minutes, servings, difficulty"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !recipe) {
    if (error) console.error(error.message);
    return null;
  }

  const [sections, { data: tips }, { data: categoryLink }, { data: tagLinks }] = await Promise.all([
    fetchRecipeSections(supabase, id),
    supabase.from("recipe_tips").select("tip").eq("recipe_id", id).order("display_order"),
    supabase.from("recipe_categories").select("category_id").eq("recipe_id", id).maybeSingle(),
    supabase.from("recipe_tags").select("tag_id").eq("recipe_id", id),
  ]);

  return {
    id: recipe.id,
    title: recipe.title,
    slug: recipe.slug,
    description: recipe.description ?? "",
    imageUrl: recipe.image_url ?? null,
    sourceUrl: recipe.source_url ?? null,
    prepTimeMinutes: recipe.prep_time_minutes ?? 0,
    cookTimeMinutes: recipe.cook_time_minutes ?? 0,
    servings: recipe.servings ?? 1,
    difficulty: recipe.difficulty ?? "facile",
    categoryId: categoryLink?.category_id ?? null,
    tagIds: (tagLinks ?? []).map((link) => link.tag_id),
    sections: sections.map((section) => ({
      title: section.title,
      ingredients: section.ingredients.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unit: i.unit,
      })),
      steps: section.steps.map((s) => ({ description: s.description })),
    })),
    tips: (tips ?? []).map((t) => ({ tip: t.tip })),
  };
}

/**
 * Renvoie les noms d'ingrédients les plus utilisés à travers toutes
 * les recettes, du plus fréquent au moins fréquent. Sert à proposer
 * des suggestions de saisie dans le formulaire de recette.
 */
export async function getPopularIngredientNames(limit = 150): Promise<string[]> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase.from("ingredients").select("name");

    if (error || !data) {
      if (error) console.error("Erreur lors de la récupération des ingrédients :", error.message);
      return [];
    }

    const counts = new Map<string, number>();
    for (const row of data) {
      const name = row.name?.trim();
      if (!name) continue;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name]) => name);
  } catch (err) {
    rethrowNextInternalError(err);
    console.error("Erreur inattendue lors de la récupération des ingrédients :", err);
    return [];
  }
}

export async function getTags() {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("tags")
      .select("id, name, slug")
      .order("name");

    if (error) {
      console.error("Erreur lors de la récupération des tags :", error.message);
      return [];
    }

    return data ?? [];
  } catch (err) {
    rethrowNextInternalError(err);
    console.error("Erreur inattendue lors de la récupération des tags :", err);
    return [];
  }
}

export async function getCategories() {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("categories")
      .select("id, name, slug")
      .order("name");

    if (error) {
      console.error("Erreur lors de la récupération des catégories :", error.message);
      return [];
    }

    return data ?? [];
  } catch (err) {
    rethrowNextInternalError(err);
    console.error("Erreur inattendue lors de la récupération des catégories :", err);
    return [];
  }
}

export interface PublicRecipeSection {
  id: string | null;
  title: string;
  ingredients: { id: string; name: string; quantity: number | null; unit: string | null }[];
  steps: { id: string; stepNumber: number; description: string }[];
}

export interface RecipeDetail extends Recipe {
  sourceUrl: string | null;
  sections: PublicRecipeSection[];
  tips: { id: string; tip: string }[];
  tags: { id: string; name: string }[];
}

/**
 * Récupère une recette complète (parties, ingrédients, étapes,
 * conseils, catégorie) à partir de son slug, pour la page de fiche
 * recette. Renvoie null si aucune recette ne correspond.
 */
export async function getRecipeBySlug(slug: string): Promise<RecipeDetail | null> {
  const supabase = await createClient();

  const { data: recipe, error: recipeError } = await supabase
    .from("recipes")
    .select(
      "id, title, slug, description, image_url, source_url, prep_time_minutes, cook_time_minutes, servings, difficulty"
    )
    .eq("slug", slug)
    .maybeSingle();

  if (recipeError || !recipe) {
    if (recipeError) {
      console.error("Erreur lors de la récupération de la recette :", recipeError.message);
    }
    return null;
  }

  const [sections, { data: tips }, { data: categoryLink }, { data: tagLinks }] = await Promise.all([
    fetchRecipeSections(supabase, recipe.id),
    supabase.from("recipe_tips").select("id, tip").eq("recipe_id", recipe.id).order("display_order"),
    supabase
      .from("recipe_categories")
      .select("categories ( name )")
      .eq("recipe_id", recipe.id)
      .maybeSingle(),
    supabase.from("recipe_tags").select("tags ( id, name )").eq("recipe_id", recipe.id),
  ]);

  const categoryEntry = categoryLink?.categories;
  const category = Array.isArray(categoryEntry) ? categoryEntry[0]?.name : undefined;
  const resolvedCategory = category ?? "Plats";

  const tags = (tagLinks ?? []).flatMap((link) => {
    const entry = link.tags;
    const tagList = Array.isArray(entry) ? entry : entry ? [entry] : [];
    return tagList.map((tag: { id: string; name: string }) => ({ id: tag.id, name: tag.name }));
  });

  return {
    id: recipe.id,
    title: recipe.title,
    slug: recipe.slug,
    description: recipe.description ?? "",
    imageUrl: recipe.image_url ?? null,
    sourceUrl: recipe.source_url ?? null,
    prepTimeMinutes: recipe.prep_time_minutes ?? 0,
    cookTimeMinutes: recipe.cook_time_minutes ?? 0,
    servings: recipe.servings ?? 1,
    difficulty: recipe.difficulty ?? "facile",
    category: resolvedCategory,
    accentColor: categoryAccent[resolvedCategory] ?? "kiwi",
    sections,
    tips: (tips ?? []).map((t) => ({ id: t.id, tip: t.tip })),
    tags,
  };
}

const RECIPE_COLUMNS =
  "id, title, slug, description, image_url, prep_time_minutes, cook_time_minutes, servings, difficulty";

function mapRecipeRow(row: RecipeRow, categoryByRecipeId: Map<string, string>): Recipe {
  const category = categoryByRecipeId.get(row.id) ?? "Plats";
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description ?? "",
    imageUrl: row.image_url ?? null,
    prepTimeMinutes: row.prep_time_minutes ?? 0,
    cookTimeMinutes: row.cook_time_minutes ?? 0,
    servings: row.servings ?? 1,
    difficulty: row.difficulty ?? "facile",
    category,
    accentColor: categoryAccent[category] ?? "kiwi",
  };
}

/**
 * Renvoie une correspondance recipe_id -> nom de catégorie, uniquement
 * pour les recettes demandées (donc rapide même avec des milliers de recettes).
 */
async function getCategoryMap(supabase: SupabaseServerClient, recipeIds: string[]) {
  const categoryByRecipeId = new Map<string, string>();
  if (recipeIds.length === 0) return categoryByRecipeId;

  const { data: categoryLinks } = await supabase
    .from("recipe_categories")
    .select("recipe_id, categories ( name )")
    .in("recipe_id", recipeIds);

  for (const link of (categoryLinks as CategoryLinkRow[] | null) ?? []) {
    const categoryEntry = Array.isArray(link.categories) ? link.categories[0] : link.categories;
    if (categoryEntry?.name) {
      categoryByRecipeId.set(link.recipe_id, categoryEntry.name);
    }
  }
  return categoryByRecipeId;
}

/**
 * Charge des recettes à partir de leurs identifiants, en conservant
 * l'ordre des identifiants fournis.
 */
async function fetchRecipesInOrder(
  supabase: SupabaseServerClient,
  ids: string[]
): Promise<Recipe[]> {
  if (ids.length === 0) return [];

  const { data: rows, error } = await supabase
    .from("recipes")
    .select(RECIPE_COLUMNS)
    .in("id", ids);

  if (error || !rows) {
    if (error) console.error("Erreur lors de la récupération des recettes :", error.message);
    return [];
  }

  const categoryByRecipeId = await getCategoryMap(supabase, ids);
  const byId = new Map((rows as RecipeRow[]).map((row) => [row.id, row]));

  return ids
    .map((id) => byId.get(id))
    .filter((row): row is RecipeRow => Boolean(row))
    .map((row) => mapRecipeRow(row, categoryByRecipeId));
}

// ============================================================
// Suggestions de l'accueil (idées, saison, boissons, etc.)
// ============================================================

async function recipeIdsInCategory(
  supabase: SupabaseServerClient,
  categorySlug: string
): Promise<string[]> {
  const { data, error } = await supabase
    .from("recipe_categories")
    .select("recipe_id, categories!inner ( slug )")
    .eq("categories.slug", categorySlug);

  if (error) {
    console.error("Erreur lors de la recherche par catégorie :", error.message);
    return [];
  }
  return (data ?? []).map((link) => link.recipe_id as string);
}

async function recipeIdsWithTag(
  supabase: SupabaseServerClient,
  tagSlug: string
): Promise<string[]> {
  const { data, error } = await supabase
    .from("recipe_tags")
    .select("recipe_id, tags!inner ( slug )")
    .eq("tags.slug", tagSlug);

  if (error) {
    console.error("Erreur lors de la recherche par tag :", error.message);
    return [];
  }
  return (data ?? []).map((link) => link.recipe_id as string);
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Tire au sort `limit` recettes parmi les identifiants donnés : une
 * "idée" qui change à chaque visite est plus utile qu'une liste figée.
 * Renvoie un tableau vide si aucune recette ne correspond.
 */
async function pickRandomRecipes(
  supabase: SupabaseServerClient,
  ids: Iterable<string>,
  limit: number
): Promise<Recipe[]> {
  const picked = shuffle(Array.from(new Set(ids))).slice(0, limit);
  return fetchRecipesInOrder(supabase, picked);
}

async function safeRecipes(label: string, fn: () => Promise<Recipe[]>): Promise<Recipe[]> {
  try {
    return await fn();
  } catch (err) {
    rethrowNextInternalError(err);
    console.error(`Erreur inattendue (${label}) :`, err);
    return [];
  }
}

/** Les "repas" : catégorie Repas ou tag Repas. */
async function mealRecipeIds(supabase: SupabaseServerClient): Promise<Set<string>> {
  const [fromCategory, fromTag] = await Promise.all([
    recipeIdsInCategory(supabase, "repas"),
    recipeIdsWithTag(supabase, "repas"),
  ]);
  return new Set([...fromCategory, ...fromTag]);
}

/** Idées de repas (catégorie ou tag "Repas"), tirées au hasard. */
export async function getMealSuggestions(limit: number): Promise<Recipe[]> {
  return safeRecipes("idées repas", async () => {
    const supabase = await createClient();
    return pickRandomRecipes(supabase, await mealRecipeIds(supabase), limit);
  });
}

/** Recettes portant un tag (ex : petit-déjeuner, goûter), tirées au hasard. */
export async function getTagSuggestions(tagSlug: string, limit: number): Promise<Recipe[]> {
  return safeRecipes(`tag ${tagSlug}`, async () => {
    const supabase = await createClient();
    return pickRandomRecipes(supabase, await recipeIdsWithTag(supabase, tagSlug), limit);
  });
}

/** Recettes d'une catégorie (ex : boissons, produits ménagers), tirées au hasard. */
export async function getCategorySuggestions(
  categorySlug: string,
  limit: number
): Promise<Recipe[]> {
  return safeRecipes(`catégorie ${categorySlug}`, async () => {
    const supabase = await createClient();
    return pickRandomRecipes(supabase, await recipeIdsInCategory(supabase, categorySlug), limit);
  });
}

/**
 * Recettes de saison : portent le tag de la saison ET sont des repas
 * (pas de desserts, boissons ou produits ménagers).
 */
export async function getSeasonalMeals(seasonSlug: string, limit: number): Promise<Recipe[]> {
  return safeRecipes(`saison ${seasonSlug}`, async () => {
    const supabase = await createClient();
    const [seasonIds, meals] = await Promise.all([
      recipeIdsWithTag(supabase, seasonSlug),
      mealRecipeIds(supabase),
    ]);
    return pickRandomRecipes(
      supabase,
      seasonIds.filter((id) => meals.has(id)),
      limit
    );
  });
}

type LastEatenRow = RecipeRow & { last_eaten_at: string | null };

/**
 * Recettes mangées le plus récemment (nécessite d'avoir coché
 * "mangée" au moins une fois dans la liste de la semaine).
 */
export async function getRecentlyEatenRecipes(limit: number): Promise<Recipe[]> {
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("recipes")
    .select(`${RECIPE_COLUMNS}, last_eaten_at`)
    .not("last_eaten_at", "is", null)
    .order("last_eaten_at", { ascending: false })
    .limit(limit);

  if (error || !rows) {
    if (error) console.error("Erreur lors de la récupération des recettes mangées :", error.message);
    return [];
  }

  const categoryByRecipeId = await getCategoryMap(supabase, rows.map((r) => r.id));
  return (rows as LastEatenRow[]).map((row) => mapRecipeRow(row, categoryByRecipeId));
}

/**
 * Recettes jamais mangées, ou mangées il y a le plus longtemps,
 * pour remettre en lumière les recettes qu'on oublie.
 */
export async function getForgottenRecipes(limit: number): Promise<Recipe[]> {
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("recipes")
    .select(`${RECIPE_COLUMNS}, last_eaten_at`)
    .order("last_eaten_at", { ascending: true, nullsFirst: true })
    .limit(limit);

  if (error || !rows) {
    if (error) console.error("Erreur lors de la récupération des recettes oubliées :", error.message);
    return [];
  }

  const categoryByRecipeId = await getCategoryMap(supabase, rows.map((r) => r.id));
  return (rows as LastEatenRow[]).map((row) => mapRecipeRow(row, categoryByRecipeId));
}

// ============================================================
// Recherche (tolérante aux fautes, par titre, ingrédient, tag...)
// ============================================================

/**
 * Recherche avancée côté base de données (fonction SQL `search_recipes`,
 * voir supabase/maj_3_recherche.sql) : insensible aux accents, aux
 * majuscules, aux fautes de frappe, et qui regarde les titres, les
 * ingrédients, les tags, les catégories et les descriptions.
 * Renvoie les identifiants classés par pertinence, ou null si la
 * fonction n'est pas (encore) installée.
 */
async function searchRecipeIds(
  supabase: SupabaseServerClient,
  term: string
): Promise<string[] | null> {
  const { data, error } = await supabase.rpc("search_recipes", { search_term: term });

  if (error || !data) {
    if (error) {
      console.error("Recherche avancée indisponible, recherche simple utilisée :", error.message);
    }
    return null;
  }

  return (data as { result_id: string }[]).map((row) => row.result_id);
}

/**
 * Recherche simple de secours (sans tolérance aux fautes) : titre,
 * description et ingrédients. Utilisée uniquement tant que le script
 * SQL de recherche avancée n'a pas été exécuté.
 */
async function fallbackSearchIds(
  supabase: SupabaseServerClient,
  term: string
): Promise<string[]> {
  const escaped = term.replace(/[%_,()*]/g, " ").trim();
  if (!escaped) return [];

  const [{ data: byRecipe }, { data: byIngredient }] = await Promise.all([
    supabase
      .from("recipes")
      .select("id")
      .or(`title.ilike.%${escaped}%,description.ilike.%${escaped}%`)
      .limit(300),
    supabase.from("ingredients").select("recipe_id").ilike("name", `%${escaped}%`).limit(300),
  ]);

  const ids = new Set<string>();
  for (const row of byRecipe ?? []) ids.add(row.id as string);
  for (const row of byIngredient ?? []) ids.add(row.recipe_id as string);
  return Array.from(ids);
}

async function rankedSearchIds(supabase: SupabaseServerClient, term: string): Promise<string[]> {
  return (await searchRecipeIds(supabase, term)) ?? (await fallbackSearchIds(supabase, term));
}

export interface PaginatedRecipes {
  recipes: Recipe[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * Comme getRecipes, mais découpée en pages : renvoie seulement
 * `pageSize` recettes pour la page demandée, plus le nombre total
 * de recettes correspondant aux filtres (pour afficher "page 2/8").
 * Utilisée par le catalogue, qui doit rester rapide même avec
 * beaucoup de recettes. Avec une recherche, les résultats sont
 * classés par pertinence.
 */
export async function getRecipesPaginated(filters?: {
  search?: string;
  categorySlug?: string;
  sort?: "recent" | "oldest" | "alpha";
  page?: number;
  pageSize?: number;
}): Promise<PaginatedRecipes> {
  const supabase = await createClient();
  const page = Math.max(1, filters?.page ?? 1);
  const pageSize = filters?.pageSize ?? 24;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const empty: PaginatedRecipes = { recipes: [], total: 0, page: 1, pageSize, totalPages: 1 };

  const term = filters?.search?.trim();

  // --- Avec une recherche : résultats classés par pertinence ---
  if (term) {
    let ids = await rankedSearchIds(supabase, term);

    if (filters?.categorySlug) {
      const inCategory = new Set(await recipeIdsInCategory(supabase, filters.categorySlug));
      ids = ids.filter((id) => inCategory.has(id));
    }

    const total = ids.length;
    if (total === 0) return empty;

    return {
      recipes: await fetchRecipesInOrder(supabase, ids.slice(from, to + 1)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  // --- Sans recherche : liste classique, triée ---
  let recipeIdFilter: string[] | null = null;
  if (filters?.categorySlug) {
    recipeIdFilter = await recipeIdsInCategory(supabase, filters.categorySlug);
    if (recipeIdFilter.length === 0) return empty;
  }

  let query = supabase.from("recipes").select(RECIPE_COLUMNS, { count: "exact" });

  if (recipeIdFilter) {
    query = query.in("id", recipeIdFilter);
  }

  const sort = filters?.sort ?? "recent";
  query =
    sort === "alpha"
      ? query.order("title", { ascending: true })
      : query.order("created_at", { ascending: sort === "oldest" });

  const { data: recipeRows, error: recipesError, count } = await query.range(from, to);

  if (recipesError) {
    console.error("Erreur lors de la récupération des recettes :", recipesError.message);
    return empty;
  }

  const rows = (recipeRows as RecipeRow[]) ?? [];
  const categoryByRecipeId = await getCategoryMap(supabase, rows.map((row) => row.id));
  const recipes = rows.map((row) => mapRecipeRow(row, categoryByRecipeId));
  const total = count ?? recipes.length;

  return {
    recipes,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/**
 * Liste complète (sans pagination), utilisée par l'administration.
 * Avec une recherche, la même recherche tolérante aux fautes que sur
 * le site est utilisée (limitée aux 150 meilleurs résultats).
 */
export async function getRecipes(filters?: {
  search?: string;
  categorySlug?: string;
  sort?: "recent" | "oldest" | "alpha";
}): Promise<Recipe[]> {
  const supabase = await createClient();

  let recipeIdFilter: string[] | null = null;

  const term = filters?.search?.trim();
  if (term) {
    recipeIdFilter = (await rankedSearchIds(supabase, term)).slice(0, 150);
    if (recipeIdFilter.length === 0) return [];
  }

  if (filters?.categorySlug) {
    const inCategory = new Set(await recipeIdsInCategory(supabase, filters.categorySlug));
    recipeIdFilter = recipeIdFilter
      ? recipeIdFilter.filter((id) => inCategory.has(id))
      : Array.from(inCategory);
    if (recipeIdFilter.length === 0) return [];
  }

  let query = supabase.from("recipes").select(RECIPE_COLUMNS);

  if (recipeIdFilter) {
    query = query.in("id", recipeIdFilter);
  }

  const sort = filters?.sort ?? "recent";
  const { data: recipeRows, error: recipesError } =
    sort === "alpha"
      ? await query.order("title", { ascending: true })
      : await query.order("created_at", { ascending: sort === "oldest" });

  if (recipesError) {
    console.error("Erreur lors de la récupération des recettes :", recipesError.message);
    return [];
  }

  const rows = (recipeRows as RecipeRow[]) ?? [];
  const categoryByRecipeId = await getCategoryMap(supabase, rows.map((row) => row.id));
  return rows.map((row) => mapRecipeRow(row, categoryByRecipeId));
}
