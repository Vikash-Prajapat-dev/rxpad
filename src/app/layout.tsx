import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { DemoBanner } from "@/components/demo-banner";
import { ServiceWorker } from "@/components/service-worker";
import { isDemo } from "@/lib/demo";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/700.css";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "RxPad",
    description: (await getTranslations("landing"))("description"),
    icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  };
}

export const viewport: Viewport = { themeColor: "#0f766e" };

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // The landing page's text is only rendered on the server; keep it out of the browser bundle.
  const { landing: _serverOnly, ...messages } = await getMessages();

  return (
    <html lang={await getLocale()}>
      <body>
        {isDemo() && <DemoBanner />}
        <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
