import Link from "next/link";
import {
  Search,
  Sparkles,
  UtensilsCrossed,
  CupSoda,
  SprayCan,
  History,
  Hourglass,
  Flower2,
  Sun,
  Leaf,
  Snowflake,
  Coffee,
} from "lucide-react";
import { RecipeCard } from "@/components/RecipeCard";
import { CategoryPills } from "@/components/CategoryPills";
import { SiteHeader } from "@/components/SiteHeader";
import { HomeSection, HomeEmptyHint } from "@/components/HomeSection";
import {
  getRecipesPaginated,
  getMealSuggestions,
  getTagSuggestions,
  getCategorySuggestions,
  getSeasonalMeals,
  getRecentlyEatenRecipes,
  getForgottenRecipes,
  getCategories,
  isLoggedIn,
} from "@/lib/recipes";
import { getMealPeriod, getCurrentSeason } from "@/lib/time-context";
import type { Recipe } from "@/types/recipe";

const seasonIcon = {
  printemps: Flower2,
  ete: Sun,
  automne: Leaf,
  hiver: Snowflake,
} as const;

function Cards({ recipes }: { recipes: Recipe[] }) {
  return (
    <>
      {recipes.map((recipe) => (
        <RecipeCard key={recipe.id} recipe={recipe} />
      ))}
    </>
  );
}

export default async function Home() {
  const mealPeriod = getMealPeriod();
  const season = getCurrentSeason();
  const isMainMeal = mealPeriod.slug === "repas";

  const [
    { recipes: latest },
    categories,
    mealSuggestions,
    seasonSuggestions,
    drinks,
    cleaning,
    recentlyEaten,
    forgotten,
    loggedIn,
  ] = await Promise.all([
    getRecipesPaginated({ pageSize: 4 }),
    getCategories(),
    isMainMeal ? getMealSuggestions(4) : getTagSuggestions(mealPeriod.slug, 4),
    getSeasonalMeals(season.slug, 4),
    getCategorySuggestions("boissons", 4),
    getCategorySuggestions("produits-menagers", 4),
    getRecentlyEatenRecipes(4),
    getForgottenRecipes(4),
    isLoggedIn(),
  ]);

  const SeasonIcon = seasonIcon[season.slug as keyof typeof seasonIcon] ?? Leaf;

  return (
    <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <SiteHeader />

      {/* Bandeau d'accueil + recherche */}
      <section className="relative overflow-hidden rounded-3xl bg-mango text-center px-5 py-10 sm:py-14 mb-6">
        <div className="absolute -top-12 -left-10 w-44 h-44 rounded-full bg-pulp/60" />
        <div className="absolute -bottom-16 -right-8 w-52 h-52 rounded-full bg-papaya/50" />
        <div className="absolute top-6 right-[18%] w-10 h-10 rounded-full bg-kiwi/80 hidden sm:block" />
        <div className="relative">
          <h1 className="font-display text-xl sm:text-3xl md:text-4xl text-white mb-3 leading-relaxed sm:whitespace-nowrap">
            on cuisine quoi aujourd&apos;hui ?
          </h1>
          <p className="text-white text-sm mb-6">plus de 1000 recettes, toutes au même endroit</p>
          <form method="get" action="/recettes" className="max-w-md mx-auto relative">
            <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              name="q"
              placeholder="rechercher une recette, un ingrédient..."
              className="w-full h-12 pl-11 pr-4 rounded-full bg-surface text-sm text-foreground outline-none placeholder:text-muted shadow-sm"
            />
          </form>
        </div>
      </section>

      {/* Filtres */}
      <CategoryPills categories={categories} />

      {/* Dernières recettes ajoutées */}
      <HomeSection
        title="Ajoutées récemment"
        subtitle="Les dernières recettes de ta bibliothèque"
        icon={Sparkles}
        accent="mango"
        href="/recettes"
        hrefLabel="Toutes les recettes"
      >
        <Cards recipes={latest} />
      </HomeSection>

      {/* Idée selon le moment de la journée */}
      {mealSuggestions.length > 0 ? (
        <HomeSection
          title={`Idée ${mealPeriod.title}`}
          subtitle="Une sélection au hasard, différente à chaque visite"
          icon={isMainMeal ? UtensilsCrossed : Coffee}
          accent="papaya"
          href={isMainMeal ? "/recettes?categorie=repas" : undefined}
        >
          <Cards recipes={mealSuggestions} />
        </HomeSection>
      ) : (
        loggedIn && (
          <HomeEmptyHint>
            {isMainMeal
              ? "Aucune recette dans la catégorie « Repas » pour l'instant : classe tes recettes de repas dans cette catégorie pour voir des idées ici."
              : `Aucune recette taguée « ${mealPeriod.slug} » pour l'instant. Ajoute ce tag à quelques recettes pour voir des idées pour ${mealPeriod.label} ici.`}
          </HomeEmptyHint>
        )
      )}

      {/* Recettes de saison (repas uniquement) */}
      {seasonSuggestions.length > 0 ? (
        <HomeSection
          title={`Recettes de saison : ${season.label}`}
          subtitle="Des repas à cuisiner en ce moment"
          icon={SeasonIcon}
          accent="kiwi"
        >
          <Cards recipes={seasonSuggestions} />
        </HomeSection>
      ) : (
        loggedIn && (
          <HomeEmptyHint>
            Aucun repas tagué « {season.slug} » pour l&apos;instant. Ajoute ce tag à quelques
            recettes de la catégorie « Repas » pour voir des suggestions de saison ici.
          </HomeEmptyHint>
        )
      )}

      {/* Boissons */}
      {drinks.length > 0 ? (
        <HomeSection
          title="Boissons"
          subtitle="Cocktails, jus, boissons chaudes..."
          icon={CupSoda}
          accent="pulp"
          href="/recettes?categorie=boissons"
        >
          <Cards recipes={drinks} />
        </HomeSection>
      ) : (
        loggedIn && (
          <HomeEmptyHint>
            Aucune recette dans la catégorie « Boissons » pour l&apos;instant : la section
            apparaîtra dès qu&apos;il y en aura une.
          </HomeEmptyHint>
        )
      )}

      {/* Produits ménagers */}
      {cleaning.length > 0 ? (
        <HomeSection
          title="Produits ménagers"
          subtitle="Recettes maison pour l'entretien"
          icon={SprayCan}
          accent="leaf"
          href="/recettes?categorie=produits-menagers"
        >
          <Cards recipes={cleaning} />
        </HomeSection>
      ) : (
        loggedIn && (
          <HomeEmptyHint>
            Aucune recette dans la catégorie « Produits ménagers » pour l&apos;instant : la section
            apparaîtra dès qu&apos;il y en aura une.
          </HomeEmptyHint>
        )
      )}

      {/* Mangées récemment */}
      {recentlyEaten.length > 0 && (
        <HomeSection
          title="Mangées récemment"
          subtitle="Ce que tu as cuisiné ces derniers temps"
          icon={History}
          accent="honey"
        >
          <Cards recipes={recentlyEaten} />
        </HomeSection>
      )}

      {/* Recettes oubliées */}
      {forgotten.length > 0 && (
        <HomeSection
          title="Ça fait longtemps..."
          subtitle="Des recettes à ressortir"
          icon={Hourglass}
          accent="mango"
        >
          <Cards recipes={forgotten} />
        </HomeSection>
      )}

      <div className="text-center mt-2">
        <Link href="/recettes" className="text-sm text-foreground">
          Voir toutes les recettes →
        </Link>
      </div>
    </main>
  );
}
