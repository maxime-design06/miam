import Link from "next/link";
import { Clock, Soup, ChefHat, Cake, Salad, UtensilsCrossed, CupSoda, SprayCan } from "lucide-react";
import type { Recipe } from "@/types/recipe";

export const accentBg: Record<Recipe["accentColor"], string> = {
  papaya: "bg-papaya",
  mango: "bg-mango",
  pulp: "bg-pulp",
  kiwi: "bg-kiwi",
  leaf: "bg-leaf",
  honey: "bg-honey",
};

// Sur fond clair (jaune/pulp), on assombrit l'icône plutôt que
// de la mettre en blanc, pour garder un bon contraste.
export const accentIconColor: Record<Recipe["accentColor"], string> = {
  papaya: "text-white",
  mango: "text-white",
  pulp: "text-[#5C3A0F]",
  kiwi: "text-[#2E3A19]",
  leaf: "text-white",
  honey: "text-cream",
};

export const categoryIcon: Record<string, React.ComponentType<{ className?: string }>> = {
  Entrées: Soup,
  Plats: ChefHat,
  Desserts: Cake,
  Rapide: Salad,
  Repas: UtensilsCrossed,
  Boissons: CupSoda,
  "Produits ménagers": SprayCan,
};

export function RecipeCard({ recipe }: { recipe: Recipe }) {
  const Icon = categoryIcon[recipe.category] ?? ChefHat;
  const totalTime = recipe.prepTimeMinutes + recipe.cookTimeMinutes;

  return (
    <Link
      href={`/recettes/${recipe.slug}`}
      className="block bg-surface rounded-2xl overflow-hidden hover:opacity-90 transition"
    >
      {recipe.imageUrl ? (
        <img
          src={recipe.imageUrl}
          alt={recipe.title}
          className="h-24 w-full object-cover"
          loading="lazy"
        />
      ) : (
        <div
          className={`h-24 flex items-center justify-center ${accentBg[recipe.accentColor]}`}
        >
          <Icon className={`w-7 h-7 ${accentIconColor[recipe.accentColor]}`} />
        </div>
      )}
      <div className="p-3">
        <p className="font-heading font-bold text-sm text-foreground mb-1.5">
          {recipe.title}
        </p>
        <div className="flex gap-2.5 text-xs text-muted">
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {totalTime} min
          </span>
          <span>{recipe.difficulty}</span>
        </div>
      </div>
    </Link>
  );
}
