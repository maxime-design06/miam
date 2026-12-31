"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export type AddEntryResult = { ok: true } | { ok: false; error: string };

const STORAGE_BUCKET = "recipe-images";

export async function addToWeeklyList(recipeId: string, slug: string): Promise<string> {
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("weekly_recipes")
    .select("id")
    .eq("recipe_id", recipeId)
    .maybeSingle();

  let entryId = existing?.id as string | undefined;

  if (!entryId) {
    const { data: inserted, error } = await supabase
      .from("weekly_recipes")
      .insert({ recipe_id: recipeId })
      .select("id")
      .single();

    if (error || !inserted) {
      throw new Error(error?.message ?? "Impossible d'ajouter la recette.");
    }
    entryId = inserted.id;
  }

  revalidatePath("/semaine");
  revalidatePath(`/recettes/${slug}`);

  if (!entryId) {
    throw new Error("Impossible de déterminer l'identifiant de la recette ajoutée.");
  }

  return entryId;
}

/**
 * Supprime les informations complémentaires (lien, photo, description,
 * jour) d'entrées de la semaine, ainsi que les photos envoyées.
 * Sans identifiants : concerne toutes les entrées.
 */
async function deleteExtras(supabase: SupabaseServerClient, ids?: string[]) {
  let query = supabase.from("weekly_entry_extras").select("weekly_id, image_url");
  if (ids) query = query.in("weekly_id", ids);

  const { data: rows, error } = await query;
  if (error || !rows || rows.length === 0) return;

  const marker = `/${STORAGE_BUCKET}/`;
  const paths = rows
    .map((row) => row.image_url as string | null)
    .filter((url): url is string => Boolean(url) && url!.includes(marker))
    .map((url) => decodeURIComponent(url.split(marker)[1].split("?")[0]));

  if (paths.length > 0) {
    await supabase.storage.from(STORAGE_BUCKET).remove(paths);
  }

  await supabase
    .from("weekly_entry_extras")
    .delete()
    .in(
      "weekly_id",
      rows.map((row) => row.weekly_id as string)
    );
}

export async function removeFromWeeklyList(id: string, slug: string | null) {
  const supabase = await createClient();
  await deleteExtras(supabase, [id]);
  await supabase.from("weekly_recipes").delete().eq("id", id);

  revalidatePath("/semaine");
  if (slug) revalidatePath(`/recettes/${slug}`);
}

/** Ajoute "https://" si l'adresse n'a pas de protocole. Renvoie null si invalide. */
function normalizeUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withProtocol);
    return url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Ajoute une entrée libre à la semaine : un titre, et en option un lien
 * vers une recette externe, une photo, une description et un jour.
 * Au moins un titre, un lien ou une photo est nécessaire.
 */
export async function addCustomWeeklyEntry(formData: FormData): Promise<AddEntryResult> {
  const rawTitle = String(formData.get("title") ?? "").trim();
  const rawLink = String(formData.get("link") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const dayValue = Number(formData.get("day") ?? "");
  const day = Number.isInteger(dayValue) && dayValue >= 1 && dayValue <= 7 ? dayValue : null;
  const photo = formData.get("photo");
  const photoFile = photo instanceof File && photo.size > 0 ? photo : null;

  const linkUrl = normalizeUrl(rawLink);
  if (rawLink && !linkUrl) {
    return { ok: false, error: "Le lien n'est pas valide (exemple : https://site.fr/recette)." };
  }

  if (!rawTitle && !linkUrl && !photoFile) {
    return { ok: false, error: "Indique au moins un titre, un lien ou une photo." };
  }

  const title =
    rawTitle ||
    (linkUrl ? new URL(linkUrl).hostname.replace(/^www\./, "") : "Recette en photo");

  const supabase = await createClient();

  // 1. Photo (facultative)
  let imageUrl: string | null = null;
  if (photoFile) {
    const extension = photoFile.name.split(".").pop() || "webp";
    const path = `semaine/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(path, photoFile, { contentType: photoFile.type, upsert: false });

    if (uploadError) {
      console.error("Erreur lors de l'envoi de la photo :", uploadError.message);
      return { ok: false, error: `La photo n'a pas pu être envoyée (${uploadError.message}).` };
    }
    imageUrl = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl;
  }

  // 2. Entrée de la semaine
  const { data: inserted, error } = await supabase
    .from("weekly_recipes")
    .insert({ custom_title: title })
    .select("id")
    .single();

  if (error || !inserted) {
    console.error("Erreur lors de l'ajout de l'entrée libre :", error?.message);
    return { ok: false, error: `L'ajout a échoué (${error?.message ?? "erreur inconnue"}).` };
  }

  // 3. Informations facultatives (lien, photo, description, jour)
  if (linkUrl || imageUrl || description || day) {
    const { error: extrasError } = await supabase.from("weekly_entry_extras").insert({
      weekly_id: inserted.id,
      link_url: linkUrl,
      image_url: imageUrl,
      description: description || null,
      day_of_week: day,
    });

    if (extrasError) {
      console.error("Erreur lors de l'ajout des détails :", extrasError.message);
      await supabase.from("weekly_recipes").delete().eq("id", inserted.id);
      return {
        ok: false,
        error: `Les détails n'ont pas pu être enregistrés (${extrasError.message}). Le script SQL « maj_2_semaine » a-t-il été exécuté ?`,
      };
    }
  }

  revalidatePath("/semaine");
  return { ok: true };
}

/** Choisit (ou retire) le jour de la semaine d'une entrée. */
export async function setWeeklyDay(id: string, formData: FormData) {
  const supabase = await createClient();
  const value = Number(formData.get("value") ?? "");
  const day = Number.isInteger(value) && value >= 1 && value <= 7 ? value : null;

  if (day === null) {
    await supabase.from("weekly_entry_extras").update({ day_of_week: null }).eq("weekly_id", id);
  } else {
    const { error } = await supabase
      .from("weekly_entry_extras")
      .upsert({ weekly_id: id, day_of_week: day }, { onConflict: "weekly_id" });
    if (error) console.error("Erreur lors du choix du jour :", error.message);
  }

  revalidatePath("/semaine");
}

export async function setWeeklyField(
  id: string,
  recipeId: string | null,
  field: "is_cooked" | "is_eaten" | "has_leftovers",
  formData: FormData
) {
  const supabase = await createClient();
  const value = formData.get("value") === "on";

  await supabase.from("weekly_recipes").update({ [field]: value }).eq("id", id);

  // On garde une trace durable de la dernière fois qu'une recette a
  // été mangée, même après avoir vidé la liste de la semaine.
  // (Les entrées libres, sans recette liée, n'ont rien à mettre à jour ici.)
  if (field === "is_eaten" && value && recipeId) {
    await supabase
      .from("recipes")
      .update({ last_eaten_at: new Date().toISOString() })
      .eq("id", recipeId);
    revalidatePath("/");
  }

  revalidatePath("/semaine");
}

export async function clearWeeklyList() {
  const supabase = await createClient();
  await deleteExtras(supabase);
  await supabase
    .from("weekly_recipes")
    .delete()
    .neq("id", "00000000-0000-0000-0000-000000000000");

  revalidatePath("/semaine");
}
