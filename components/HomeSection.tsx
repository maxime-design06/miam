import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { accentBg, accentIconColor } from "@/components/RecipeCard";
import type { Recipe } from "@/types/recipe";

type Accent = Recipe["accentColor"];

const panelBg: Record<Accent, string> = {
  papaya: "bg-papaya/10",
  mango: "bg-mango/15",
  pulp: "bg-pulp/30",
  kiwi: "bg-kiwi/25",
  leaf: "bg-leaf/20",
  honey: "bg-honey/10",
};

interface HomeSectionProps {
  title: string;
  subtitle?: string;
  icon: ComponentType<{ className?: string }>;
  accent: Accent;
  href?: string;
  hrefLabel?: string;
  children: ReactNode;
}

/**
 * Bloc de l'accueil : un fond teinté, un en-tête avec une pastille
 * d'icône colorée et les recettes dessous. Chaque bloc a sa couleur
 * pour qu'on les distingue d'un coup d'oeil.
 */
export function HomeSection({
  title,
  subtitle,
  icon: Icon,
  accent,
  href,
  hrefLabel = "Tout voir",
  children,
}: HomeSectionProps) {
  return (
    <section className={`rounded-3xl p-4 sm:p-6 mb-6 sm:mb-8 ${panelBg[accent]}`}>
      <div className="flex items-center gap-3 mb-4">
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${accentBg[accent]}`}
        >
          <Icon className={`w-5 h-5 ${accentIconColor[accent]}`} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-heading font-bold text-lg sm:text-xl text-foreground leading-tight">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-foreground mt-0.5">{subtitle}</p>}
        </div>
        {href && (
          <Link
            href={href}
            className="shrink-0 text-sm font-heading font-bold px-3.5 py-1.5 rounded-full bg-surface text-foreground"
          >
            {hrefLabel}
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">{children}</div>
    </section>
  );
}

/** Message affiché (uniquement quand on est connecté) si un bloc est vide. */
export function HomeEmptyHint({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border-2 border-dashed border-muted p-4 text-sm text-foreground mb-6 sm:mb-8">
      {children}
    </p>
  );
}
