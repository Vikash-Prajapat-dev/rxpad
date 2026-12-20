import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { isDemo } from "@/lib/demo";
import { repoUrl } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing");
  return { title: `RxPad: ${t("heroTitle")}`, description: t("description") };
}

const SOURCES = [
  { name: "Careers360", url: "https://news.careers360.com/nmc-medical-colleges-directive-sub-committee-dtc-monitor-prescription-legible-handwriting-generic-drugs-right-to-health" },
  { name: "Business Standard", url: "https://www.business-standard.com/health/nmc-asks-medical-colleges-to-form-panels-to-track-prescription-practices-125121601291_1.html" },
  { name: "Bar & Bench", url: "https://www.barandbench.com/news/doctors-handwriting-ph-high-court-declares-patients-have-fundamental-right-to-legible-medical-prescriptions" },
];

const section = "mx-auto w-full max-w-5xl px-4 py-12";
const heading = "mb-6 text-2xl font-bold sm:text-3xl";
const card = "rounded-lg border p-4";

export default async function LandingPage() {
  const t = await getTranslations("landing");
  const disclaimer = (await getTranslations("home"))("disclaimer");
  const repo = repoUrl();
  // On a clinic's own installation there is no demo to offer, only signing in.
  const demoUrl = isDemo() ? "/login" : process.env.DEMO_URL;

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:block focus:p-2">
        {t("skip")}
      </a>
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 p-4">
        <span className="text-xl font-bold text-primary">RxPad</span>
        <div className="flex flex-wrap items-center gap-2">
          <LanguageToggle />
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">{t("signIn")}</Link>
          </Button>
        </div>
      </header>

      <main id="main">
        <section className={`${section} grid items-center gap-8 md:grid-cols-2`}>
          <div className="flex flex-col gap-5">
            <h1 className="text-4xl font-bold leading-tight text-primary sm:text-5xl">{t("heroTitle")}</h1>
            <p className="text-lg">{t("heroSub")}</p>
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link href={demoUrl ?? "/login"}>{demoUrl ? t("tryDemo") : t("signIn")}</Link>
              </Button>
              <Button asChild variant="outline">
                <a href="#install">{t("install")}</a>
              </Button>
            </div>
          </div>
          <figure className="flex flex-col gap-2">
            <div className="flex flex-col gap-3 rounded-md border bg-white p-5 text-sm text-black shadow-lg">
              <div className="flex justify-between gap-3 border-b-2 border-black pb-2">
                <div>
                  <p className="font-bold">{t("sample.doctor")}</p>
                  <p>{t("sample.reg")}</p>
                </div>
                <p className="font-bold">{t("sample.clinic")}</p>
              </div>
              <p>{t("sample.patient")}</p>
              <p className="text-2xl font-bold leading-none">℞</p>
              <ol className="list-decimal pl-5">
                <li className="mb-2">
                  <p className="text-base font-bold">PARACETAMOL 500 mg</p>
                  <p>{t("sample.one")}</p>
                </li>
                <li>
                  <p className="text-base font-bold">CETIRIZINE 10 mg</p>
                  <p>{t("sample.two")}</p>
                </li>
              </ol>
              <p>{t("sample.advice")}</p>
              <p className="mt-4 self-end border-t border-black px-6">{t("sample.signature")}</p>
            </div>
            <figcaption className="text-center text-sm text-muted-foreground">{t("sample.label")}</figcaption>
          </figure>
        </section>

        <section className="bg-muted">
          <div className={section}>
            <h2 className={heading}>{t("problemTitle")}</h2>
            <div className="flex max-w-3xl flex-col gap-4">
              <p>{t("problemNmc")}</p>
              <p>{t("problemCourt")}</p>
              <p>{t("problemGap")}</p>
              <p className="text-sm">
                {t("sources")}{" "}
                {SOURCES.map((source) => (
                  <a key={source.url} href={source.url} rel="noreferrer" className="mr-3 underline">
                    {source.name}
                  </a>
                ))}
              </p>
            </div>
          </div>
        </section>

        <section className={section}>
          <h2 className={heading}>{t("howTitle")}</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {([1, 2, 3] as const).map((n) => (
              <li key={n} className={card}>
                <span aria-hidden className="mb-2 flex size-8 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">
                  {n}
                </span>
                <h3 className="font-semibold">{t(`step${n}Title`)}</h3>
                <p>{t(`step${n}`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-muted">
          <div className={section}>
            <h2 className={heading}>{t("featuresTitle")}</h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {([1, 2, 3, 4, 5, 6] as const).map((n) => (
                <li key={n} className={`${card} bg-background`}>
                  <h3 className="font-semibold text-primary">{t(`f${n}Title`)}</h3>
                  <p>{t(`f${n}`)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={`${section} grid gap-8 md:grid-cols-2`}>
          <div>
            <h2 className={heading}>{t("whomTitle")}</h2>
            <ul className="list-disc pl-5">
              {([1, 2, 3, 4] as const).map((n) => (
                <li key={n}>{t(`whom${n}`)}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className={heading}>{t("privacyTitle")}</h2>
            <p>{t("privacy")}</p>
          </div>
        </section>

        <section id="install" className="bg-muted">
          <div className={section}>
            <h2 className={heading}>{t("installTitle")}</h2>
            <div className="flex max-w-3xl flex-col gap-4">
              <p>{t("installIntro")}</p>
              <pre tabIndex={0} className="overflow-x-auto rounded-md bg-foreground p-4 text-sm text-background">
                <code>{`git clone ${repo}.git rxpad && cd rxpad\ncp .env.example .env\ndocker compose up -d`}</code>
              </pre>
              <p>{t("installEnv")}</p>
              <a href={`${repo}/blob/main/ADMIN_GUIDE.md`} rel="noreferrer" className="font-semibold text-primary underline">
                {t("guide")}
              </a>
            </div>
          </div>
        </section>

        <section className={section}>
          <h2 className={heading}>{t("faqTitle")}</h2>
          <div className="flex max-w-3xl flex-col gap-2">
            {([1, 2, 3, 4] as const).map((n) => (
              <details key={n} className={card}>
                <summary className="cursor-pointer font-semibold">{t(`q${n}`)}</summary>
                <p className="mt-2">{t(`a${n}`)}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-6 text-sm">
          <p>{disclaimer}</p>
          <p className="flex flex-wrap gap-4">
            <a href={repo} rel="noreferrer" className="underline">
              {t("github")}
            </a>
            <a href={`${repo}/blob/main/LICENSE`} rel="noreferrer" className="underline">
              {t("licence")}
            </a>
            <a href={`${repo}/issues`} rel="noreferrer" className="underline">
              {t("contact")}
            </a>
          </p>
        </div>
      </footer>
    </>
  );
}
