"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { apiCall } from "./api-call";
import { toItem, type Row } from "./types";

export interface EditorTemplate {
  id: string;
  name: string;
  rows: Row[];
}

/** Add a template's medicines, or keep the ones on screen as a template. */
export function TemplateBar({
  templates,
  rows,
  rowError,
  onApply,
}: {
  templates: EditorTemplate[];
  rows: Row[];
  rowError: () => string | null;
  onApply: (rows: Row[]) => void;
}) {
  const t = useTranslations("templates");
  const errors = useTranslations("rxErrors");
  const router = useRouter();
  const [name, setName] = useState("");
  const [message, setMessage] = useState<{ text: string; bad?: boolean }>();
  const [replacing, setReplacing] = useState(false);
  const exists = templates.some((x) => x.name.toLowerCase() === name.trim().toLowerCase());

  async function save() {
    const problem = !name.trim() ? t("needName") : rowError();
    if (problem) return setMessage({ text: problem, bad: true });
    if (exists && !replacing) return setReplacing(true);
    try {
      await apiCall("/api/templates", "POST", { kind: "TEMPLATE", name: name.trim(), items: rows.map(toItem) });
      setMessage({ text: t("savedAs", { name: name.trim() }) });
      setName("");
      setReplacing(false);
      router.refresh();
    } catch {
      setMessage({ text: errors("generic"), bad: true });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {templates.length > 0 && (
        <SelectField
          label={t("apply")}
          value=""
          onChange={(event) => {
            const chosen = templates.find((x) => x.id === event.target.value);
            if (chosen) onApply(chosen.rows);
          }}
          options={[{ value: "", label: t("choose") }, ...templates.map((x) => ({ value: x.id, label: x.name }))]}
        />
      )}
      {rows.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium">{t("saveAs")}</summary>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <Field
              label={t("name")}
              maxLength={80}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setReplacing(false);
                setMessage(undefined);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void save();
                }
              }}
            />
            <Button type="button" variant="outline" onClick={save}>
              {replacing ? t("replace") : t("saveButton")}
            </Button>
          </div>
          {replacing && <p className="mt-1 text-sm">{t("exists")}</p>}
          {message && (
            <p role={message.bad ? "alert" : "status"} className="mt-1 text-sm text-muted-foreground">
              {message.text}
            </p>
          )}
        </details>
      )}
    </div>
  );
}
