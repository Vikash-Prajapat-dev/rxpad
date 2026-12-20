"use client";

import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export interface PickedDrug {
  drugId: string | null;
  genericName: string;
  strength: string;
  form: string;
  defaultDose: string | null;
}

interface Match {
  id: string;
  genericName: string;
  strength: string;
  form: string;
  brands: string[];
  defaultDose: string | null;
}

/** Type a generic or brand name; arrows move, Enter picks. */
export function DrugPicker({
  inputRef,
  onPick,
}: {
  inputRef: React.Ref<HTMLInputElement>;
  onPick: (drug: PickedDrug) => void;
}) {
  const t = useTranslations("rx");
  const forms = useTranslations("forms");
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // Results remember their query, so Enter never picks from an older search.
  const [results, setResults] = useState<{ query: string; drugs: Match[] }>({ query: "", drugs: [] });
  const text = query.trim();
  const ready = results.query === text;

  useEffect(() => {
    if (!text) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let drugs: Match[] = [];
      try {
        const response = await fetch(`/api/drugs?q=${encodeURIComponent(text)}`, { signal: controller.signal });
        if (response.ok) drugs = (await response.json()).drugs;
      } catch {
        if (controller.signal.aborted) return;
      }
      // With no results the doctor can still add the name as typed.
      setResults({ query: text, drugs });
      setActive(0);
    }, 80);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  const drugs = ready ? results.drugs : [];
  const count = drugs.length + 1; // the last option is "as typed"
  const expanded = open && text !== "";

  function pick(index: number) {
    const drug = drugs[index];
    onPick(
      drug
        ? {
            drugId: drug.id,
            genericName: drug.genericName,
            strength: drug.strength,
            form: drug.form,
            defaultDose: drug.defaultDose,
          }
        : { drugId: null, genericName: text, strength: "", form: "TABLET", defaultDose: null },
    );
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="relative">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("addMedicine")}
        <input
          ref={inputRef}
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          role="combobox"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={expanded && ready ? `${listId}-${active}` : undefined}
          autoComplete="off"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              setActive((active + (event.key === "ArrowDown" ? 1 : count - 1)) % count);
            } else if (event.key === "Enter") {
              event.preventDefault();
              if (expanded && ready) pick(active);
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
        />
      </label>
      {expanded && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-md border bg-card shadow-lg"
        >
          {!ready && <li className="p-2 text-sm text-muted-foreground">{t("searching")}</li>}
          {ready &&
            Array.from({ length: count }, (_, index) => {
              const drug = drugs[index];
              return (
                <li
                  key={drug?.id ?? "typed"}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  className={cn("cursor-pointer p-2 text-sm", index === active && "bg-accent")}
                  onMouseEnter={() => setActive(index)}
                  // mousedown, so the input does not blur and close the list first
                  onMouseDown={(event) => {
                    event.preventDefault();
                    pick(index);
                  }}
                >
                  {drug ? (
                    <>
                      <span className="font-semibold uppercase">{drug.genericName}</span> {drug.strength}
                      <span className="text-muted-foreground">
                        {" · "}
                        {[forms(drug.form), drug.brands.join(", ")].filter(Boolean).join(" · ")}
                      </span>
                    </>
                  ) : (
                    t("asTyped", { name: text })
                  )}
                </li>
              );
            })}
        </ul>
      )}
    </div>
  );
}
