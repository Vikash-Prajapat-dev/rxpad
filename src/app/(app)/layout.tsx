import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/session";
import { logout } from "../login/actions";

// Each page also checks the role itself; this layout only draws the menu.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const t = await getTranslations("nav");
  const links = [
    { href: "/dashboard", label: t("dashboard") },
    { href: "/patients", label: t("patients") },
    { href: "/drugs", label: t("drugs") },
    ...(user.role !== "ASSISTANT" ? [{ href: "/reports", label: t("reports") }] : []),
    ...(user.role === "DOCTOR" ? [{ href: "/templates", label: t("templates") }] : []),
    { href: "/profile", label: t("profile") },
    ...(user.role === "ADMIN"
      ? [
          { href: "/admin/clinic", label: t("clinic") },
          { href: "/admin/users", label: t("users") },
          { href: "/admin/hints", label: t("hints") },
          { href: "/admin/audit", label: t("audit") },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-6xl p-4">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <nav className="flex flex-wrap items-center gap-4">
          <span className="text-lg font-semibold text-primary">RxPad</span>
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="text-sm font-medium hover:text-primary">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">{user.name}</span>
          <LanguageToggle />
          <form action={logout}>
            <Button type="submit" variant="ghost" size="sm">
              {t("signOut")}
            </Button>
          </form>
        </div>
      </header>
      <main className="flex flex-col gap-6">{children}</main>
    </div>
  );
}
