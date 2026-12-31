/** Jours de la semaine, numérotés comme en base : 1 = lundi ... 7 = dimanche. */
export const WEEKDAYS = [
  { value: 1, label: "Lundi" },
  { value: 2, label: "Mardi" },
  { value: 3, label: "Mercredi" },
  { value: 4, label: "Jeudi" },
  { value: 5, label: "Vendredi" },
  { value: 6, label: "Samedi" },
  { value: 7, label: "Dimanche" },
] as const;

export function weekdayLabel(value: number | null): string | null {
  return WEEKDAYS.find((day) => day.value === value)?.label ?? null;
}
