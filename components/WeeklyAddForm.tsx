"use client";

import { useRef, useState } from "react";
import { compressImageToWebp } from "@/lib/image-compression";
import { WEEKDAYS } from "@/lib/weekdays";

const inputClass =
  "w-full h-10 px-4 rounded-full bg-cream text-sm outline-none text-foreground placeholder:text-muted";

export function WeeklyAddForm({
  action,
}: {
  action: (formData: FormData) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const compressed = await compressImageToWebp(file, 1400, 0.85);
      setPhoto(compressed);
      setPreview(URL.createObjectURL(compressed));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.delete("photo");
    if (photo) formData.set("photo", photo, photo.name);

    setBusy(true);
    setError(null);
    try {
      const result = await action(formData);
      if (result.ok) {
        formRef.current?.reset();
        setPhoto(null);
        setPreview(null);
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "L'ajout a échoué. Vérifie ta connexion et réessaie."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="bg-surface rounded-2xl p-4 sm:p-5 mb-6 space-y-3"
    >
      <h2 className="font-heading font-bold text-base text-foreground">Ajouter à la semaine</h2>

      <input
        name="title"
        placeholder="Titre, ex : pâtes sauce tomate"
        className={inputClass}
      />

      <div className="grid sm:grid-cols-2 gap-3">
        <input
          name="link"
          inputMode="url"
          placeholder="Lien vers une recette externe (optionnel)"
          className={inputClass}
        />
        <select name="day" defaultValue="" aria-label="Jour de la semaine" className={inputClass}>
          <option value="">Jour de la semaine (optionnel)</option>
          {WEEKDAYS.map((day) => (
            <option key={day.value} value={day.value}>
              {day.label}
            </option>
          ))}
        </select>
      </div>

      <textarea
        name="description"
        rows={2}
        placeholder="Petite description (optionnel)"
        className="w-full px-4 py-2.5 rounded-2xl bg-cream text-sm outline-none text-foreground placeholder:text-muted"
      />

      <div className="flex flex-wrap items-center gap-3">
        <label className="h-10 px-4 inline-flex items-center rounded-full bg-cream text-sm text-foreground cursor-pointer">
          {photo ? "Changer la photo" : "Ajouter une photo (optionnel)"}
          <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
        </label>
        {preview && (
          <img src={preview} alt="Aperçu de la photo" className="h-10 w-10 rounded-xl object-cover" />
        )}
        <button
          type="submit"
          disabled={busy}
          className="h-10 px-5 rounded-full bg-leaf text-white text-sm font-heading font-bold ml-auto disabled:opacity-60"
        >
          {busy ? "Ajout..." : "Ajouter"}
        </button>
      </div>

      {error && <p className="text-sm text-papaya">{error}</p>}
    </form>
  );
}
