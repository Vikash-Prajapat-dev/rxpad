import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { formatDate } from "@/lib/dates";
import type { listPrescriptions } from "@/lib/prescriptions";

/** A patient's prescriptions, newest first. */
export async function HistoryTimeline({
  prescriptions,
  locale,
}: {
  prescriptions: Awaited<ReturnType<typeof listPrescriptions>>;
  locale: string;
}) {
  const [t, status, rx] = await Promise.all(
    ["patients", "status", "rx"].map((name) => getTranslations(name)),
  );
  if (prescriptions.length === 0) return <p className="text-sm text-muted-foreground">{t("noPrescriptions")}</p>;

  return (
    <ol className="flex flex-col gap-4 border-l-2 border-primary pl-4">
      {prescriptions.map((prescription) => (
        <li key={prescription.id} className={prescription.status === "REVISED" ? "opacity-60" : ""}>
          <p className="text-sm text-muted-foreground">
            {formatDate(prescription.printedAt ?? prescription.createdAt, locale)}
          </p>
          <Link href={`/prescriptions/${prescription.id}`} className="font-semibold underline">
            {prescription.year}/{prescription.number}
            {prescription.version > 1 && ` (v${prescription.version})`}
          </Link>
          <span className="ml-2 text-sm">
            {status(prescription.status)} · {prescription.doctor.name}
          </span>
          {prescription.diagnosis && (
            <p className="text-sm">
              {rx("diagnosis")}: {prescription.diagnosis}
            </p>
          )}
          <ul className="text-sm">
            {prescription.items.map((item) => (
              <li key={item.id}>
                <span className="font-medium uppercase">{item.genericName}</span> {item.strength} · {item.frequency} ·{" "}
                {rx("daysShort", { days: item.durationDays })}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
