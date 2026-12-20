"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { FREQUENCY_CHOICES, parseFrequency } from "@/lib/frequency";
import { MAX_DURATION_DAYS } from "@/lib/quantity";
import { VITALS } from "@/lib/schemas";
import { DrugPicker, type PickedDrug } from "./drug-picker";
import { MedicineRow } from "./medicine-row";
import { Preview, type Header } from "./preview";
import type { Draft, Row } from "./types";

export interface Doctor {
  id: string;
  name: string;
  qualification: string | null;
  registrationNo: string | null;
}

/** Fields of a row that must be filled before it can be saved. */
function problems(row: Row) {
  const days = Number(row.days);
  return [
    !row.strength.trim() && "strength",
    !row.dose.trim() && "dose",
    !parseFrequency(row.frequency) && "frequency",
    !(Number.isInteger(days) && days >= 1 && days <= MAX_DURATION_DAYS) && "days",
    row.quantity !== "" && !(Number(row.quantity) > 0) && "quantity",
  ].filter(Boolean) as ("strength" | "dose" | "frequency" | "days" | "quantity")[];
}

export function Editor({
  prescriptionId,
  patientId,
  header,
  doctors,
  chooseDoctor,
  initial,
  today,
  justSaved = false,
}: {
  prescriptionId?: string;
  patientId: string;
  header: Omit<Header, "doctor">;
  doctors: Doctor[];
  /** Assistants pick the doctor; a doctor's name is already set. */
  chooseDoctor: boolean;
  initial: Draft;
  today: string;
  justSaved?: boolean;
}) {
  const t = useTranslations("rx");
  const errors = useTranslations("rxErrors");
  const router = useRouter();
  const choicesId = useId();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  // An error is shown only until the draft it was about changes.
  const [failure, setFailure] = useState<{ message: string; about: Draft }>();
  const [status, setStatus] = useState<"idle" | "saving" | "saved">(justSaved ? "saved" : "idle");
  const picker = useRef<HTMLInputElement>(null);
  const focusRow = useRef<string>(undefined);
  const nextKey = useRef(0);
  const dirty = draft !== saved;
  const error = failure?.about === draft ? failure.message : undefined;
  const setError = (message: string) => setFailure({ message, about: draft });

  const change = (changes: Partial<Draft>) => setDraft((current) => ({ ...current, ...changes }));
  const changeRow = (key: string, changes: Partial<Row>) =>
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) => (row.key === key ? { ...row, ...changes } : row)),
    }));

  function addDrug(drug: PickedDrug) {
    const key = `new-${nextKey.current++}`;
    const counted = drug.form === "TABLET" || drug.form === "CAPSULE";
    const row: Row = {
      key,
      drugId: drug.drugId,
      genericName: drug.genericName,
      strength: drug.strength,
      form: drug.form as Row["form"],
      dose: drug.defaultDose ?? (counted ? "1" : ""),
      frequency: "",
      days: "",
      timing: "",
      instructions: "",
      quantity: "",
      doseHint: Boolean(drug.defaultDose),
    };
    focusRow.current = key;
    setDraft((current) => ({ ...current, rows: [...current.rows, row] }));
  }

  // Move to the first box of a new medicine that still needs typing.
  useEffect(() => {
    if (!focusRow.current) return;
    const row = document.querySelector(`[data-row="${focusRow.current}"]`);
    const input = [...(row?.querySelectorAll<HTMLInputElement>("input") ?? [])].find((i) => !i.value);
    input?.focus();
    focusRow.current = undefined;
  }, [draft.rows.length]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    if (status === "saving") return;
    setFailure(undefined);
    if (chooseDoctor && !draft.doctorId) return setError(errors("DOCTOR_REQUIRED"));
    for (const [index, row] of draft.rows.entries()) {
      const fields = problems(row);
      if (fields.length > 0) {
        return setError(errors("row", { row: index + 1, fields: fields.map((f) => t(f)).join(", ") }));
      }
    }

    setStatus("saving");
    const sent = draft;
    const body = {
      ...(!prescriptionId && { patientId }),
      doctorId: chooseDoctor ? sent.doctorId : null,
      complaints: sent.complaints,
      diagnosis: sent.diagnosis,
      advice: sent.advice,
      followUpDate: sent.followUpDate,
      vitals: sent.vitals,
      items: sent.rows.map(({ key: _key, days, quantity, timing, doseHint: _hint, ...row }) => ({
        ...row,
        durationDays: Number(days),
        timing: timing || null,
        quantity: quantity === "" ? null : Number(quantity),
      })),
    };
    try {
      const response = await fetch(`/api/prescriptions${prescriptionId ? `/${prescriptionId}` : ""}`, {
        method: prescriptionId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) {
        setStatus("idle");
        const code = result.error?.code;
        return setError(errors(code && errors.has(code) ? code : "generic"));
      }
      setSaved(sent);
      if (prescriptionId) {
        setStatus("saved");
        router.refresh();
      } else {
        // The new draft has its own address; stay "saving" until it loads.
        router.replace(`/prescriptions/${result.prescription.id}?saved=1`);
      }
    } catch {
      setStatus("idle");
      setError(errors("generic"));
    }
  }

  const doctor = doctors.find((d) => d.id === draft.doctorId);

  return (
    <div
      className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
          event.preventDefault();
          void save();
        }
      }}
    >
      <div className="flex flex-col gap-4">
        {chooseDoctor && (
          <SelectField
            label={t("doctor")}
            value={draft.doctorId}
            onChange={(event) => change({ doctorId: event.target.value })}
            options={[
              { value: "", label: t("chooseDoctor") },
              ...doctors.map((d) => ({ value: d.id, label: d.name })),
            ]}
          />
        )}
        <TextAreaField
          label={t("complaints")}
          rows={2}
          maxLength={2000}
          value={draft.complaints}
          onChange={(event) => change({ complaints: event.target.value })}
        />
        <TextAreaField
          label={t("diagnosis")}
          rows={2}
          maxLength={2000}
          value={draft.diagnosis}
          onChange={(event) => change({ diagnosis: event.target.value })}
        />
        <details open={Object.values(initial.vitals).some(Boolean)}>
          <summary className="cursor-pointer text-sm font-medium">{t("vitals")}</summary>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {VITALS.map((name) => (
              <Field
                key={name}
                label={t(name)}
                maxLength={20}
                value={draft.vitals[name] ?? ""}
                onChange={(event) => change({ vitals: { ...draft.vitals, [name]: event.target.value } })}
              />
            ))}
          </div>
        </details>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t("medicines")}</h2>
          <ol className="flex flex-col gap-3">
            {draft.rows.map((row, index) => (
              <MedicineRow
                key={row.key}
                row={row}
                number={index + 1}
                choicesId={choicesId}
                onChange={(changes) => changeRow(row.key, changes)}
                onRemove={() => change({ rows: draft.rows.filter((r) => r.key !== row.key) })}
                onDone={() => picker.current?.focus()}
              />
            ))}
          </ol>
          <DrugPicker inputRef={picker} onPick={addDrug} />
          <p className="text-xs text-muted-foreground">{t("keys")}</p>
          <datalist id={choicesId}>
            {FREQUENCY_CHOICES.map((choice) => (
              <option key={choice} value={choice} />
            ))}
          </datalist>
        </section>

        <TextAreaField
          label={t("advice")}
          rows={2}
          maxLength={2000}
          value={draft.advice}
          onChange={(event) => change({ advice: event.target.value })}
        />
        <Field
          label={t("followUp")}
          type="date"
          min={today}
          className="sm:w-52"
          value={draft.followUpDate}
          onChange={(event) => change({ followUpDate: event.target.value })}
        />

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={save} disabled={status === "saving"}>
            {status === "saving" ? t("saving") : t("save")}
          </Button>
          <span role="status" className="text-sm text-muted-foreground">
            {dirty ? t("unsaved") : status === "saved" ? t("saved") : ""}
          </span>
        </div>
      </div>

      <div className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-auto">
        <Preview header={{ ...header, doctor }} draft={draft} />
      </div>
    </div>
  );
}
