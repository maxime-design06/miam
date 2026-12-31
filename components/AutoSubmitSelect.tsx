"use client";

export function AutoSubmitSelect({
  action,
  defaultValue,
  options,
  emptyLabel,
  ariaLabel,
}: {
  action: (formData: FormData) => void;
  defaultValue: string;
  options: { value: string | number; label: string }[];
  emptyLabel: string;
  ariaLabel: string;
}) {
  return (
    <form action={action}>
      <select
        name="value"
        defaultValue={defaultValue}
        aria-label={ariaLabel}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="h-8 px-3 rounded-full bg-cream text-xs text-foreground outline-none cursor-pointer"
      >
        <option value="">{emptyLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </form>
  );
}
