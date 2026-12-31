import Link from "next/link";
import { Search, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getRecipes } from "@/lib/recipes";
import { signOut, deleteRecipe } from "@/app/admin/actions";
import { ConfirmDeleteButton } from "@/components/ConfirmDeleteButton";

const sortOptions = [
  { value: "recent", label: "plus récentes" },
  { value: "oldest", label: "plus anciennes" },
  { value: "alpha", label: "ordre alphabétique" },
];

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: "recent" | "oldest" | "alpha"; error?: string }>;
}) {
  const { q, sort, error } = await searchParams;
  const supabase = await createClient();
  const [recipes, { data: userData }] = await Promise.all([
    getRecipes({ search: q, sort: sort ?? "recent" }),
    supabase.auth.getUser(),
  ]);
  const email = userData.user?.email ?? "";

  return (
    <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-8">
        <h1 className="font-display text-2xl text-papaya">miam admin</h1>
        <Link href="/" className="text-sm text-foreground">
          Voir le site
        </Link>
      </header>

      {/* Profil */}
      <section className="bg-surface rounded-2xl p-4 sm:p-5 mb-6 flex flex-wrap items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-papaya text-white font-heading font-bold text-lg flex items-center justify-center shrink-0">
          {email.charAt(0).toUpperCase() || "?"}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted">Connecté en tant que</p>
          <p className="font-heading font-bold text-sm text-foreground break-all">{email}</p>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-cream text-foreground text-sm font-heading font-bold"
          >
            <LogOut className="w-4 h-4" />
            Se déconnecter
          </button>
        </form>
      </section>

      {error && (
        <p className="text-sm text-papaya mb-4">
          Une erreur est survenue, l&apos;action n&apos;a pas pu être effectuée. Réessaie.
        </p>
      )}

      <div className="flex flex-wrap gap-3 mb-6">
        <Link
          href="/admin/recettes/nouvelle"
          className="inline-block px-4 py-2 rounded-full bg-papaya text-white text-sm font-heading font-bold"
        >
          + Ajouter une recette
        </Link>
        <Link
          href="/admin/tags"
          className="inline-block px-4 py-2 rounded-full bg-surface text-foreground text-sm font-heading font-bold"
        >
          Gérer les tags
        </Link>
        <Link
          href="/admin/categories"
          className="inline-block px-4 py-2 rounded-full bg-surface text-foreground text-sm font-heading font-bold"
        >
          Gérer les catégories
        </Link>
        <Link
          href="/admin/recettes/importer"
          className="inline-block px-4 py-2 rounded-full bg-surface text-foreground text-sm font-heading font-bold"
        >
          Importer depuis Instagram
        </Link>
      </div>

      {/* Recherche et tri */}
      <form method="get" action="/admin" className="flex flex-col sm:flex-row gap-2 mb-6">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            name="q"
            defaultValue={q ?? ""}
            placeholder="rechercher par mot-clé..."
            className="w-full h-10 pl-10 pr-4 rounded-full bg-surface text-sm outline-none text-foreground"
          />
        </div>
        <div className="flex gap-2">
          <select
            name="sort"
            defaultValue={sort ?? "recent"}
            className="flex-1 sm:flex-none h-10 px-4 rounded-full bg-surface text-sm outline-none text-foreground"
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="h-10 px-4 rounded-full bg-leaf text-white text-sm font-heading font-bold shrink-0"
          >
            Filtrer
          </button>
        </div>
      </form>

      {recipes.length === 0 ? (
        <p className="text-muted text-sm">Aucune recette ne correspond.</p>
      ) : (
        <ul className="space-y-2">
          {recipes.map((recipe) => (
            <li
              key={recipe.id}
              className="flex items-center justify-between gap-3 bg-surface rounded-2xl px-4 py-3"
            >
              <span className="text-sm text-foreground truncate min-w-0">{recipe.title}</span>
              <div className="flex items-center gap-4 text-sm shrink-0">
                <Link href={`/admin/recettes/${recipe.id}`} className="text-leaf">
                  Modifier
                </Link>
                <form action={deleteRecipe.bind(null, recipe.id)}>
                  <ConfirmDeleteButton
                    className="text-papaya"
                    confirmMessage={`Supprimer définitivement "${recipe.title}" ? Cette action est irréversible.`}
                  />
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
