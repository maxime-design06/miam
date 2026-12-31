export interface TimeContext {
  slug: string;
  /** Texte à utiliser dans une phrase : "le petit-déjeuner" */
  label: string;
  /** Texte à utiliser dans un titre : "Petit-déjeuner" */
  title: string;
}

/**
 * Détermine le moment de la journée (heure de Paris, pour que ça
 * reste cohérent quel que soit le fuseau horaire du serveur).
 */
export function getMealPeriod(): TimeContext {
  const hour = Number(
    new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Europe/Paris",
      hour: "numeric",
      hour12: false,
    }).format(new Date())
  );

  if (hour >= 5 && hour < 11) {
    return { slug: "petit-dejeuner", label: "le petit-déjeuner", title: "Petit-déjeuner" };
  }
  if (hour >= 15 && hour < 18) return { slug: "gouter", label: "le goûter", title: "Goûter" };
  // Déjeuner et dîner sont fusionnés : un seul moment "Repas".
  return { slug: "repas", label: "le repas", title: "Repas" };
}

/**
 * Détermine la saison actuelle (hémisphère nord).
 */
export function getCurrentSeason(): TimeContext {
  const month = Number(
    new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Europe/Paris",
      month: "numeric",
    }).format(new Date())
  );

  if (month === 12 || month <= 2) return { slug: "hiver", label: "l'hiver", title: "Hiver" };
  if (month <= 5) return { slug: "printemps", label: "le printemps", title: "Printemps" };
  if (month <= 8) return { slug: "ete", label: "l'été", title: "Été" };
  return { slug: "automne", label: "l'automne", title: "Automne" };
}
