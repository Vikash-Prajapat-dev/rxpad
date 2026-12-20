"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { checkPrescription, type CheckContext } from "@/lib/checks";
import { FREQUENCY_CHOICES, parseFrequency } from "@/lib/frequency";
import { MAX_DURATION_DAYS } from "@/lib/quantity";
import { VITALS } from "@/lib/schemas";
import { apiCall } from "./api-call";
import { DrugPicker, type PickedDrug } from "./drug-picker";
import { MedicineRow } from "./medicine-row";
import { Preview, type Header } from "./preview";
import { TemplateBar, type EditorTemplate } from "./template-bar";
import { toItem, type Draft, type Row } from "./types";
import { WarningList } from "./warning-list";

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
  prescription,
  patientId,
  header,
  doctors,
  chooseDoctor,
  initial,
  today,
  checks,
  favourites,
  templates,
  signAs,
  justSaved = false,
  unsaved = false,
}: {
  /** Absent for a prescription not saved yet. */
  prescription?: { id: string; version: number; updatedAt: string };
  patientId: string;
  header: Omit<Header, "doctor">;
  doctors: Doctor[];
  /** Assistants pick the doctor; a doctor's name is already set. */
  chooseDoctor: boolean;
  initial: Draft;
  today: string;
  checks: CheckContext;
  favourites: PickedDrug[];
  /** Null for assistants: templates belong to doctors. */
  templates: EditorTemplate[] | null;
  /** The signed-in doctor's name, if this user may lock. */
  signAs?: string;
  justSaved?: boolean;
  /** The starting content was copied and is not stored yet. */
  unsaved?: boolean;
}) {
  const t = useTranslations("rx");
  const errors = useTranslations("rxErrors");
  const router = useRouter();
  const choicesId = useId();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState<Draft | null>(unsaved ? null : initial);
  const [stamp, setStamp] = useState(prescription?.updatedAt);
  // An error is shown only until the draft it was about changes.
  const [failure, setFailure] = useState<{ message: string; about: Draft }>();
  const [status, setStatus] = useState<"idle" | "busy" | "saved">(justSaved ? "saved" : "idle");
  const [confirming, setConfirming] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const focusRow = useRef<string>(undefined);
  const nextKey = useRef(0);
  const dirty = draft !== saved;
  // A new prescription with nothing typed has nothing to lose.
  const losable = dirty && draft !== initial;
  const error = failure?.about === draft ? failure.message : undefined;
  const setError = (message: string) => setFailure({ message, about: draft });
  const warnings = checkPrescription(draft.rows, checks);
  const warned = new Set(warnings.flatMap((warning) => warning.keys));

  const change = (changes: Partial<Draft>) => {
    setConfirming(false);
    setDraft((current) => ({ ...current, ...changes }));
  };
  const changeRow = (key: string, changes: Partial<Row>) => {
    setConfirming(false);
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row) => (row.key === key ? { ...row, ...changes } : row)),
    }));
  };
  const newKey = () => `new-${nextKey.current++}`;
  const addRows = (rows: Row[]) => {
    focusRow.current = rows[0]?.key;
    setConfirming(false);
    setDraft((current) => ({ ...current, rows: [...current.rows, ...rows] }));
  };

  function addDrug(drug: PickedDrug) {
    const counted = drug.form === "TABLET" || drug.form === "CAPSULE";
    addRows([
      {
        key: newKey(),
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
      },
    ]);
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
    if (!losable) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [losable]);

  const showError = (caught: unknown) => {
    const code = caught instanceof Error ? caught.message : "generic";
    setStatus("idle");
    setError(errors(errors.has(code) ? code : "generic"));
  };

  /** The first incomplete medicine, as a message, or null. */
  function rowError() {
    for (const [index, row] of draft.rows.entries()) {
      const fields = problems(row);
      if (fields.length > 0) return errors("row", { row: index + 1, fields: fields.map((f) => t(f)).join(", ") });
    }
    return null;
  }

  async function save() {
    if (status === "busy") return;
    setFailure(undefined);
    if (chooseDoctor && !draft.doctorId) return setError(errors("DOCTOR_REQUIRED"));
    const incomplete = rowError();
    if (incomplete) return setError(incomplete);

    setStatus("busy");
    const sent = draft;
    const body = {
      ...(prescription ? { updatedAt: stamp } : { patientId }),
      doctorId: chooseDoctor ? sent.doctorId : null,
      complaints: sent.complaints,
      diagnosis: sent.diagnosis,
      advice: sent.advice,
      followUpDate: sent.followUpDate,
      vitals: sent.vitals,
      items: sent.rows.map(toItem),
    };
    try {
      const result = await apiCall<{ prescription: { id: string; updatedAt: string } }>(
        `/api/prescriptions${prescription ? `/${prescription.id}` : ""}`,
        prescription ? "PATCH" : "POST",
        body,
      );
      setSaved(sent);
      if (prescription) {
        setStamp(result.prescription.updatedAt);
        setStatus("saved");
        router.refresh();
      } else {
        // The new draft has its own address; stay busy until it loads.
        router.replace(`/prescriptions/${result.prescription.id}?saved=1`);
      }
    } catch (caught) {
      showError(caught);
    }
  }

  async function lock() {
    setStatus("busy");
    try {
      await apiCall(`/api/prescriptions/${prescription!.id}/print`, "POST", { updatedAt: stamp });
      // The page reloads as a locked prescription.
      router.refresh();
    } catch (caught) {
      setConfirming(false);
      showError(caught);
    }
  }

  async function discard() {
    setStatus("busy");
    try {
      await apiCall(`/api/prescriptions/${prescription!.id}`, "DELETE");
      router.replace(`/patients/${patientId}`);
    } catch (caught) {
      showError(caught);
    }
  }

  const doctor = doctors.find((d) => d.id === draft.doctorId);
  const revision = (prescription?.version ?? 1) > 1;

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
          {templates && (
            <TemplateBar
              templates={templates}
              rows={draft.rows}
              rowError={rowError}
              onApply={(rows) => addRows(rows.map((row) => ({ ...row, key: newKey() })))}
            />
          )}
          <ol className="flex flex-col gap-3">
            {draft.rows.map((row, index) => (
              <MedicineRow
                key={row.key}
                row={row}
                number={index + 1}
                warned={warned.has(row.key)}
                choicesId={choicesId}
                onChange={(changes) => changeRow(row.key, changes)}
                onRemove={() => change({ rows: draft.rows.filter((r) => r.key !== row.key) })}
                onDone={() => picker.current?.focus()}
              />
            ))}
          </ol>
          {draft.rows.length > 0 && <WarningList warnings={warnings} />}
          {favourites.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">{t("favourites")}</span>
              {favourites.map((drug) => (
                <Button key={drug.drugId} type="button" variant="outline" size="sm" onClick={() => addDrug(drug)}>
                  <span className="uppercase">{drug.genericName}</span> {drug.strength}
                </Button>
              ))}
            </div>
          )}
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
          <Button type="button" onClick={save} disabled={status === "busy"}>
            {status === "busy" ? t("saving") : t("save")}
          </Button>
          {signAs && prescription && (
            <Button
              type="button"
              variant="outline"
              disabled={status === "busy" || dirty}
              onClick={() => setConfirming(true)}
            >
              {t("lock")}
            </Button>
          )}
          {signAs && revision && (
            <Button type="button" variant="ghost" disabled={status === "busy"} onClick={discard}>
              {t("discard")}
            </Button>
          )}
          <span role="status" className="text-sm text-muted-foreground">
            {losable ? t("unsaved") : status === "saved" ? t("saved") : ""}
          </span>
        </div>

        {confirming && !dirty && (
          <div role="alertdialog" aria-label={t("lock")} className="flex flex-col gap-3 rounded-md border-2 p-3">
            <p className="text-sm font-medium">{t("lockConfirm", { doctor: signAs! })}</p>
            {warnings.length > 0 && <WarningList warnings={warnings} />}
            <div className="flex gap-2">
              <Button type="button" onClick={lock} disabled={status === "busy"}>
                {warnings.length > 0 ? t("lockAnyway") : t("lockYes")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
                {t("lockNo")}
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-auto">
        <Preview header={{ ...header, doctor }} draft={draft} mark={revision ? "revisedDraft" : "draft"} />
      </div>
    </div>
  );
}
