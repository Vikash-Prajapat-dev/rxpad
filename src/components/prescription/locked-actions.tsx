"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { apiCall } from "./api-call";

/** What can follow a locked prescription: a new version, or a link to it. */
export function LockedActions({
  id,
  canRevise,
  revision,
}: {
  id: string;
  canRevise: boolean;
  revision: { id: string; status: string } | null;
}) {
  const t = useTranslations("rx");
  const errors = useTranslations("rxErrors");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function revise() {
    setBusy(true);
    try {
      const result = await apiCall<{ prescription: { id: string } }>(`/api/prescriptions/${id}/revise`, "POST");
      router.push(`/prescriptions/${result.prescription.id}`);
    } catch (caught) {
      const code = caught instanceof Error ? caught.message : "generic";
      setError(errors(errors.has(code) ? code : "generic"));
      setBusy(false);
    }
  }

  if (revision) {
    return (
      <Button asChild variant="outline" className="self-start">
        <Link href={`/prescriptions/${revision.id}`}>
          {revision.status === "DRAFT" ? t("openRevision") : t("newerVersion")}
        </Link>
      </Button>
    );
  }
  if (!canRevise) return null;
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" className="self-start" disabled={busy} onClick={revise}>
        {t("revise")}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
