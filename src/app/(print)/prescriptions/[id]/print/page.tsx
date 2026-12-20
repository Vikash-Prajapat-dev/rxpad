import type { Clinic } from "@prisma/client";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createTranslator } from "next-intl";
import { getTranslations } from "next-intl/server";
import QRCode from "qrcode";
import { PrintButton } from "@/components/prescription/print-button";
import { toLocale } from "@/i18n/locales";
import { audit } from "@/lib/audit";
import { formatDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { legible } from "@/lib/legibility";
import { findPatient } from "@/lib/patients";
import { findPrescription, type Snapshot } from "@/lib/prescriptions";
import { directions, type Translate } from "@/lib/print";
import { VITALS } from "@/lib/schemas";
import { requireUser } from "@/lib/session";
import en from "@/messages/en.json";
import hi from "@/messages/hi.json";

const translator = (locale: "en" | "hi") =>
  createTranslator({ locale, messages: locale === "hi" ? hi : en }) as unknown as Translate;

/** "(1-0-1)" must not break across two lines. */
const keepTogether = (text: string) =>
  text.split(/(\([\d½¼-]+\))/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );

/** Text that is safe inside a CSS string in a <style> element. */
const cssText = (text: string) => text.replace(/[\\"<>\n\r]/g, " ");

const SIZES = ["A4", "A5"] as const;
const LANGUAGES = ["en", "hi"] as const;

export default async function PrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string; size?: string }>;
}) {
  const user = await requireUser(["DOCTOR", "ASSISTANT"]);
  const { id } = await params;
  const prescription = await findPrescription(user.clinicId, id);
  if (!prescription) notFound();
  // Only a locked prescription may reach paper.
  if (prescription.status === "DRAFT") redirect(`/prescriptions/${id}`);

  const clinic: Clinic = await prisma.clinic.findUniqueOrThrow({ where: { id: user.clinicId } });
  const signer = await prisma.user.findUniqueOrThrow({
    where: { id: prescription.doctorId },
    select: { name: true, qualification: true, registrationNo: true, signatureUrl: true },
  });
  const snapshot = (prescription.snapshot as unknown as Snapshot | null) ?? {
    patient: await findPatient(user.clinicId, prescription.patientId, { includeAnonymised: true }),
    doctor: signer,
    clinic,
  };

  const settings = (clinic.settings ?? {}) as { paperSize?: string; printLanguage?: string };
  const query = await searchParams;
  const size = SIZES.find((s) => s === query.size) ?? SIZES.find((s) => s === settings.paperSize) ?? "A4";
  const lang = toLocale(query.lang ?? settings.printLanguage) as "en" | "hi";
  // Directions are printed in both languages, the chosen one first.
  const t = translator(lang);
  const second = translator(lang === "en" ? "hi" : "en");
  const ui = await getTranslations("paper");

  const url = `${process.env.APP_URL || "http://localhost:3005"}/prescriptions/${id}`;
  const qr = await QRCode.toString(url, { type: "svg", margin: 0 });
  const vitals = (prescription.vitals ?? {}) as Record<string, string>;
  const followUp =
    prescription.followUpDate &&
    new Intl.DateTimeFormat(`${lang}-IN`, { dateStyle: "long", timeZone: "UTC" }).format(prescription.followUpDate);
  const { patient, doctor } = snapshot;
  await audit(user.id, "prescription.print", "prescription", id, { size, lang });

  return (
    <>
      {/* The paper size has to be a real @page rule for the print dialog. */}
      {/* Every page names the patient, so a loose second sheet cannot be mixed up. */}
      {/* Raw text, or the server and browser escape the quotes differently. cssText removes "<". */}
      <style
        dangerouslySetInnerHTML={{
          __html: `@page { size: ${size}; margin: ${size === "A4" ? "14mm" : "10mm"};
            @bottom-center { content: "${cssText(`${patient.name} · ${prescription.year}/${prescription.number}`)} · " counter(page) " / " counter(pages); font-size: 8pt; } }`,
        }}
      />
      <nav className="no-print mx-auto flex max-w-3xl flex-wrap items-center gap-3 p-4 text-sm">
        <Link href={`/prescriptions/${id}`} className="underline">
          ← {ui("back")}
        </Link>
        {SIZES.map((s) => (
          <Link key={s} href={`?size=${s}&lang=${lang}`} aria-current={s === size} className="rounded border px-2 py-1 aria-[current=true]:border-primary aria-[current=true]:font-bold">
            {s}
          </Link>
        ))}
        {LANGUAGES.map((l) => (
          <Link key={l} href={`?size=${size}&lang=${l}`} aria-current={l === lang} className="rounded border px-2 py-1 aria-[current=true]:border-primary aria-[current=true]:font-bold">
            {l === "en" ? "English" : "हिन्दी"}
          </Link>
        ))}
        <PrintButton label={ui("print")} />
      </nav>

      <main className={`sheet sheet-${size.toLowerCase()}`} lang={lang}>
        {(prescription.status === "REVISED" || prescription.version > 1) && (
          <p className="sheet-banner">
            {prescription.status === "REVISED"
              ? `${t("rx.mark.replaced")} / ${second("rx.mark.replaced")}`
              : `${t("rx.mark.revised")} · ${t("rx.version", { version: prescription.version })}`}
          </p>
        )}

        {clinic.letterheadUrl && (
          // A data URL from the database, so next/image has nothing to do.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={clinic.letterheadUrl} alt="" className="sheet-letterhead" />
        )}
        <header className="sheet-header">
          <div className="shrink-0">
            <p className="sheet-doctor">{doctor.name}</p>
            <p>{doctor.qualification}</p>
            {doctor.registrationNo && <p>{t("rx.regNo", { number: doctor.registrationNo })}</p>}
          </div>
          <div className="text-right">
            <p className="sheet-clinic">{snapshot.clinic.name}</p>
            <p className="whitespace-pre-line">{snapshot.clinic.address}</p>
            <p>{snapshot.clinic.phone}</p>
          </div>
        </header>

        <section className="sheet-patient">
          <p>
            <strong>{patient.name}</strong> · {t("patients.years", { age: patient.age })} · {t(`sex.${patient.sex}`)}
            {patient.weightKg ? ` · ${t("patients.kg", { weight: patient.weightKg })}` : ""}
          </p>
          <p>
            {t("paper.number", { number: `${prescription.year}/${prescription.number}` })} ·{" "}
            {formatDate(prescription.printedAt ?? prescription.createdAt, lang)}
          </p>
        </section>
        {patient.allergies.length > 0 && (
          <p>
            <strong>
              {t("patients.allergies")}: {patient.allergies.join(", ")}
            </strong>
          </p>
        )}
        {VITALS.some((name) => vitals[name]) && (
          <p>{VITALS.flatMap((name) => (vitals[name] ? [`${t(`rx.${name}`)} ${vitals[name]}`] : [])).join(" · ")}</p>
        )}
        {prescription.complaints && (
          <p className="whitespace-pre-wrap">
            <strong>{t("rx.complaints")}:</strong> {prescription.complaints}
          </p>
        )}
        {prescription.diagnosis && (
          <p className="whitespace-pre-wrap">
            <strong>{t("rx.diagnosis")}:</strong> {prescription.diagnosis}
          </p>
        )}

        <p className="sheet-rx">℞</p>
        <ol className="sheet-medicines">
          {prescription.items.map((item) => (
            <li key={item.id}>
              <div className="sheet-line">
                <p className="sheet-drug">
                  {item.genericName.toUpperCase()} <span>{legible(item.strength)}</span>
                  <small> ({t(`forms.${item.form}`)})</small>
                </p>
                {item.quantity !== null && (
                  <p className="sheet-quantity">{t("paper.total", { quantity: String(Number(item.quantity)) })}</p>
                )}
              </div>
              <p>{keepTogether(directions(item, t))}</p>
              <p lang={lang === "en" ? "hi" : "en"}>{keepTogether(directions(item, second))}</p>
              {item.instructions && <p>{item.instructions}</p>}
            </li>
          ))}
        </ol>

        {prescription.advice && (
          <p className="sheet-closing whitespace-pre-wrap">
            <strong>{t("rx.advice")}:</strong> {prescription.advice}
          </p>
        )}
        {followUp && (
          <p className="sheet-closing">
            <strong>
              {t("rx.followUp")}: {followUp}
            </strong>
          </p>
        )}

        <footer className="sheet-footer">
          <div className="sheet-qr">
            <span dangerouslySetInnerHTML={{ __html: qr }} />
            <small>{t("paper.scan")}</small>
          </div>
          {snapshot.clinic.footer && <p className="sheet-note">{snapshot.clinic.footer}</p>}
          <div className="sheet-signature">
            {signer.signatureUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={signer.signatureUrl} alt="" />
            )}
            <p>{doctor.name}</p>
            <p>{t("paper.signature")}</p>
          </div>
        </footer>
      </main>
    </>
  );
}
