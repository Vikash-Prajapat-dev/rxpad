"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { apiCall } from "./api-call";

/** The patient's right to a copy, and to be erased. */
export function PatientDataActions({ id, name, canDelete }: { id: string; name: string; canDelete: boolean }) {
  const t = useTranslations("privacy");
  const errors = useTranslations("rxErrors");
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function erase() {
    setBusy(true);
    try {
      await apiCall(`/api/patients/${id}`, "DELETE");
      router.replace("/patients");
      router.refresh();
    } catch {
      setError(errors("generic"));
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-md border p-3">
      <h2 className="font-semibold">{t("title")}</h2>
      <Button asChild variant="outline" className="self-start">
        {/* A plain link: the browser downloads the file. */}
        <a href={`/api/patients/${id}/export`} download>
          {t("export")}
        </a>
      </Button>
      {canDelete && (
        <details>
          <summary className="cursor-pointer text-sm font-medium text-destructive">{t("delete")}</summary>
          <div className="mt-2 flex flex-col gap-2">
            <p className="text-sm">{t("deleteWarning")}</p>
            <Field label={t("typeName", { name })} value={typed} onChange={(event) => setTyped(event.target.value)} />
            <Button type="button" className="self-start" disabled={busy || typed.trim() !== name} onClick={erase}>
              {t("deleteButton")}
            </Button>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        </details>
      )}
    </section>
  );
}
