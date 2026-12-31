import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { getWeeklyList } from "@/lib/weekly";
import { isLoggedIn } from "@/lib/recipes";
import {
  removeFromWeeklyList,
  setWeeklyField,
  clearWeeklyList,
  addCustomWeeklyEntry,
  setWeeklyDay,
} from "@/app/semaine/actions";
import { AutoSubmitCheckbox } from "@/components/AutoSubmitCheckbox";
import { AutoSubmitSelect } from "@/components/AutoSubmitSelect";
import { WeeklyAddForm } from "@/components/WeeklyAddForm";
import { WEEKDAYS, weekdayLabel } from "@/lib/weekdays";
import { SiteHeader } from "@/components/SiteHeader";

const statusFields = [
  { field: "isCooked" as const, key: "is_cooked" as const, label: "Cuisinée" },
  { field: "isEaten" as const, key: "is_eaten" as const, label: "Mangée" },
  { field: "hasLeftovers" as const, key: "has_leftovers" as const, label: "Restes" },
];

export default async function SemainePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const [entries, loggedIn] = await Promise.all([getWeeklyList(), isLoggedIn()]);

  // Regroupement par jour (les entrées sans jour sont à la fin). Les titres
  // de jour ne s'affichent que si au moins une entrée a un jour.
  const hasAnyDay = entries.some((entry) => entry.dayOfWeek !== null);
  const groups: { key: string; label: string; entries: typeof entries }[] = [];
  for (const entry of entries) {
    const key = entry.dayOfWeek ? String(entry.dayOfWeek) : "none";
    let group = groups.find((g) => g.key === key);
    if (!group) {
      group = {
        key,
        label: weekdayLabel(entry.dayOfWeek) ?? "Sans jour précis",
        entries: [],
      };
      groups.push(group);
    }
    group.entries.push(entry);
  }

  return (
    <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <SiteHeader />

      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <h1 className="font-heading font-bold text-2xl text-foreground">Cette semaine</h1>
        <span className="text-sm text-muted">
          {entries.length} recette{entries.length > 1 ? "s" : ""}
        </span>
      </div>

      {error && (
        <p className="text-sm text-papaya mb-4">
          Une erreur est survenue. Réessaie.
        </p>
      )}

      {loggedIn && <WeeklyAddForm action={addCustomWeeklyEntry} />}

      {loggedIn && entries.length > 0 && (
        <form action={clearWeeklyList} className="mb-6">
          <button type="submit" className="text-sm text-papaya">
            Vider la liste
          </button>
        </form>
      )}

      {entries.length === 0 ? (
        <p className="text-muted text-sm">
          Aucune recette pour cette semaine. Ajoute-en depuis une fiche recette, ou juste un texte
          libre ci-dessus.
        </p>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.key}>
              {hasAnyDay && (
                <h2 className="font-heading font-bold text-sm text-foreground mb-2 px-1">
                  {group.label}
                </h2>
              )}
              <ul className="space-y-3">
                {group.entries.map((entry) => {
                  const thumb = entry.imageUrl ? (
                    <img
                      src={entry.imageUrl}
                      alt={entry.title}
                      className="w-20 h-20 rounded-xl object-cover shrink-0"
                      loading="lazy"
                    />
                  ) : null;

                  return (
                    <li
                      key={entry.id}
                      className="bg-surface rounded-2xl p-4 flex flex-col md:flex-row md:items-center gap-4"
                    >
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        {thumb &&
                          (entry.slug ? (
                            <Link href={`/recettes/${entry.slug}`}>{thumb}</Link>
                          ) : (
                            <a href={entry.imageUrl ?? "#"} target="_blank" rel="noopener noreferrer">
                              {thumb}
                            </a>
                          ))}
                        <div className="min-w-0">
                          {entry.slug ? (
                            <Link
                              href={`/recettes/${entry.slug}`}
                              className="font-heading font-bold text-sm text-foreground"
                            >
                              {entry.title}
                            </Link>
                          ) : (
                            <span className="font-heading font-bold text-sm text-foreground">
                              {entry.title}
                            </span>
                          )}
                          {entry.description && (
                            <p className="text-xs text-foreground mt-1 whitespace-pre-line">
                              {entry.description}
                            </p>
                          )}
                          {entry.linkUrl && (
                            <a
                              href={entry.linkUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full bg-mango text-white text-xs font-heading font-bold"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Voir la recette
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                        {statusFields.map(({ field, key, label }) => {
                          const value = entry[field];
                          if (!loggedIn) {
                            return (
                              <span
                                key={key}
                                className={`flex items-center gap-1.5 ${
                                  value ? "text-leaf" : "text-muted"
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    value ? "bg-leaf" : "bg-muted"
                                  }`}
                                />
                                {label}
                              </span>
                            );
                          }
                          return (
                            <AutoSubmitCheckbox
                              key={key}
                              action={setWeeklyField.bind(null, entry.id, entry.recipeId, key)}
                              defaultChecked={value}
                              label={label}
                            />
                          );
                        })}
                        {loggedIn && (
                          <AutoSubmitSelect
                            action={setWeeklyDay.bind(null, entry.id)}
                            defaultValue={entry.dayOfWeek ? String(entry.dayOfWeek) : ""}
                            options={WEEKDAYS.map((d) => ({ value: d.value, label: d.label }))}
                            emptyLabel="Pas de jour"
                            ariaLabel="Jour de la semaine"
                          />
                        )}
                      </div>

                      {loggedIn && (
                        <form action={removeFromWeeklyList.bind(null, entry.id, entry.slug)}>
                          <button type="submit" className="text-xs text-papaya">
                            Retirer
                          </button>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
