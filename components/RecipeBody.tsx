"use client";

import { useState } from "react";
import { Clock, Users } from "lucide-react";

interface Section {
  id: string | null;
  title: string;
  ingredients: { id: string; name: string; quantity: number | null; unit: string | null }[];
  steps: { id: string; stepNumber: number; description: string }[];
}

const MULTIPLIERS = [1, 2, 3, 4];

function formatNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return String(rounded).replace(".", ",");
}

/** Multiplie une quantité et passe à l'unité supérieure quand c'est plus lisible (1500 g -> 1,5 kg). */
function scale(quantity: number, unit: string | null, multiplier: number) {
  let value = quantity * multiplier;
  let finalUnit = unit;

  if (multiplier > 1) {
    if (unit === "g" && value >= 1000) {
      value /= 1000;
      finalUnit = "kg";
    } else if (unit === "ml" && value >= 1000) {
      value /= 1000;
      finalUnit = "l";
    } else if (unit === "cl" && value >= 100) {
      value /= 100;
      finalUnit = "l";
    }
  }
  return { value, unit: finalUnit };
}

function formatIngredient(
  quantity: number | null,
  unit: string | null,
  name: string,
  multiplier: number
) {
  if (quantity === null) return name;
  const scaled = scale(quantity, unit, multiplier);
  const number = formatNumber(scaled.value);
  return scaled.unit ? `${number} ${scaled.unit} de ${name}` : `${number} ${name}`;
}

export function RecipeBody({
  totalTime,
  servings,
  difficulty,
  sections,
}: {
  totalTime: number;
  servings: number;
  difficulty: string;
  sections: Section[];
}) {
  const [multiplier, setMultiplier] = useState(1);

  return (
    <>
      {/* Informations pratiques */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-foreground mb-10 bg-surface rounded-2xl p-4">
        <span className="flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-muted" />
          {totalTime} min
        </span>
        <span className="flex items-center gap-1.5">
          <Users className="w-4 h-4 text-muted" />
          {servings * multiplier} pers.
        </span>
        <span className="capitalize">{difficulty}</span>

        <div className="flex items-center gap-1.5 sm:ml-auto" role="group" aria-label="Multiplier les quantités">
          <span className="text-muted mr-1">Quantités</span>
          {MULTIPLIERS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setMultiplier(value)}
              aria-pressed={multiplier === value}
              className={`min-w-10 h-9 px-3 rounded-full text-sm font-heading font-bold ${
                multiplier === value ? "bg-leaf text-white" : "bg-cream text-foreground"
              }`}
            >
              ×{value}
            </button>
          ))}
        </div>
      </div>

      {sections.map((section, index) => (
        <div key={section.id ?? index} className="mb-10">
          {section.title && (
            <h2 className="font-heading font-bold text-base text-papaya mb-4">{section.title}</h2>
          )}
          <div className="grid md:grid-cols-[1fr_1.6fr] gap-10">
            {/* Ingrédients */}
            <section>
              <h3 className="font-heading font-bold text-lg text-foreground mb-4">Ingrédients</h3>
              {section.ingredients.length === 0 ? (
                <p className="text-muted text-sm">Aucun ingrédient renseigné.</p>
              ) : (
                <ul className="space-y-2 text-sm text-foreground">
                  {section.ingredients.map((ingredient) => (
                    <li key={ingredient.id} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-leaf mt-1.5 shrink-0" />
                      {formatIngredient(
                        ingredient.quantity,
                        ingredient.unit,
                        ingredient.name,
                        multiplier
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Étapes */}
            <section>
              <h3 className="font-heading font-bold text-lg text-foreground mb-4">Préparation</h3>
              {section.steps.length === 0 ? (
                <p className="text-muted text-sm">Aucune étape renseignée.</p>
              ) : (
                <ol className="space-y-4">
                  {section.steps.map((step) => (
                    <li key={step.id} className="flex gap-3 text-sm text-foreground">
                      <span className="font-heading font-bold text-papaya shrink-0">
                        {step.stepNumber}
                      </span>
                      <p>{step.description}</p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>
      ))}
    </>
  );
}
