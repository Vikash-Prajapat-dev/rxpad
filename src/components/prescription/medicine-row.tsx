"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { parseFrequency } from "@/lib/frequency";
import { computeQuantity, MAX_DURATION_DAYS } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { useFrequencyWords } from "./preview";
import { workOut, type Row } from "./types";

const FORMS = ["TABLET", "CAPSULE", "SYRUP", "INJECTION", "DROPS", "OINTMENT"];

export function MedicineRow({
  row,
  number,
  warned,
  choicesId,
  onChange,
  onRemove,
  onDone,
}: {
  row: Row;
  number: number;
  warned: boolean;
  choicesId: string;
  onChange: (changes: Partial<Row>) => void;
  onRemove: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("rx");
  const forms = useTranslations("forms");
  const timing = useTranslations("timing");
  const frequency = useTranslations("frequency");
  const reasons = useTranslations("quantity");
  const disclaimer = useTranslations("home");
  const words = useFrequencyWords();

  const result = computeQuantity(workOut(row));
  const liquid = result.quantity === null && result.reason === "MANUAL_FORM";
  const badFrequency = row.frequency.trim() !== "" && !parseFrequency(row.frequency);
  // Say why there is no quantity, once there is enough to work from.
  const reason =
    result.quantity === null && result.reason !== "FREQUENCY" && result.reason !== "DURATION" && !row.quantity
      ? result.reason
      : null;

  const bind = (name: "strength" | "dose" | "frequency" | "days" | "instructions" | "quantity") => ({
    name,
    value: row[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      onChange({ [name]: event.target.value, ...(name === "dose" && { doseHint: false }) }),
  });

  return (
    <li data-row={row.key} className={cn("flex flex-col gap-2 rounded-md border p-3", warned && "border-2 border-destructive")}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-bold uppercase">
          {number}. {row.genericName}
        </p>
        <Button type="button" variant="ghost" size="sm" onClick={onRemove} aria-label={`${t("remove")} ${row.genericName}`}>
          {t("remove")}
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Field label={t("strength")} maxLength={60} {...bind("strength")} />
        <SelectField
          label={t("form")}
          value={row.form}
          onChange={(event) => onChange({ form: event.target.value as Row["form"] })}
          options={FORMS.map((value) => ({ value, label: forms(value) }))}
        />
        <Field label={t("dose")} maxLength={40} {...bind("dose")} />
        <div>
          <Field
            label={t("frequency")}
            list={choicesId}
            maxLength={40}
            autoComplete="off"
            aria-invalid={badFrequency}
            {...bind("frequency")}
          />
          <p className={badFrequency ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
            {badFrequency ? frequency("invalid") : words(row.frequency)}
          </p>
        </div>
        <Field label={t("days")} type="number" inputMode="numeric" min={1} max={MAX_DURATION_DAYS} {...bind("days")} />
        <SelectField
          label={t("timing")}
          value={row.timing}
          onChange={(event) => onChange({ timing: event.target.value as Row["timing"] })}
          options={[
            { value: "", label: t("noTiming") },
            { value: "BEFORE_FOOD", label: timing("BEFORE_FOOD") },
            { value: "AFTER_FOOD", label: timing("AFTER_FOOD") },
          ]}
        />
        <div>
          <Field
            label={liquid ? t("quantityVolume") : t("quantity")}
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            placeholder={result.quantity === null ? "" : String(result.quantity)}
            {...bind("quantity")}
          />
          {row.quantity && result.quantity !== null && (
            <p className="text-xs text-muted-foreground">{t("workedOut", { quantity: result.quantity })}</p>
          )}
        </div>
        <div className="col-span-2">
          <Field
            label={t("instructions")}
            maxLength={200}
            {...bind("instructions")}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onDone();
              }
            }}
          />
        </div>
      </div>
      {reason && <p className="text-xs text-muted-foreground">{reasons(reason)}</p>}
      {row.doseHint && (
        <p className="text-xs text-muted-foreground">
          {t("doseHint")} {disclaimer("disclaimer")}
        </p>
      )}
    </li>
  );
}
