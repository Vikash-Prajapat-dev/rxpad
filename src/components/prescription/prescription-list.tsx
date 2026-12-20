import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { formatDate } from "@/lib/dates";
import type { listPrescriptions } from "@/lib/prescriptions";

export async function PrescriptionList({
  prescriptions,
  locale,
  empty,
  showPatient = false,
}: {
  prescriptions: Awaited<ReturnType<typeof listPrescriptions>>;
  locale: string;
  empty: string;
  showPatient?: boolean;
}) {
  const status = await getTranslations("status");
  if (prescriptions.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y rounded-md border">
      {prescriptions.map((prescription) => (
        <li key={prescription.id}>
          <Link href={`/prescriptions/${prescription.id}`} className="block p-3 hover:bg-accent">
            <span className="font-semibold">
              {showPatient ? prescription.patient.name : `${prescription.year}/${prescription.number}`}
              {prescription.version > 1 && ` (v${prescription.version})`}
            </span>
            <span className="ml-2 text-sm text-muted-foreground">
              {[
                formatDate(prescription.createdAt, locale),
                status(prescription.status),
                prescription.doctor.name,
                prescription.items.map((item) => item.genericName.toUpperCase()).join(", "),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
