/** Screens in Hindi, and what each role can reach. */
import { expect, signIn, test, useHindi } from "./helpers";

const HINDI = /[ऀ-ॿ]/;

test("the landing page is in English and Hindi", async ({ page, baseURL }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Write prescriptions anyone can read.");
  await useHindi(page, baseURL!);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(HINDI);
});

const SCREENS = {
  doctor: ["/patients", "/drugs", "/templates", "/reports", "/profile", "/prescriptions/new?patientId=demo-patient-3"],
  admin: ["/patients", "/drugs", "/reports", "/admin/clinic", "/admin/users", "/admin/hints", "/admin/audit"],
} as const;

for (const [role, urls] of Object.entries(SCREENS)) {
  test(`${role} screens are in Hindi`, async ({ page, baseURL }) => {
    await useHindi(page, baseURL!);
    await signIn(page, role as keyof typeof SCREENS);
    for (const url of urls) {
      await page.goto(url);
      expect(new URL(page.url()).pathname, url).toBe(url.split("?")[0]);
      // The heading of a new prescription is the patient's name, so look below it.
      const heading = page.locator(url.startsWith("/prescriptions") ? "main section h2" : "main h1");
      await expect(heading, url).toHaveText(HINDI);
    }
  });
}

test("a visitor is sent to sign in", async ({ page }) => {
  await page.goto("/patients");
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get("/api/patients")).status()).toBe(401);
});

test("an assistant drafts but cannot lock", async ({ page }) => {
  await signIn(page, "assistant");
  await page.goto("/prescriptions/new?patientId=demo-patient-4");
  await page.getByLabel(/^Doctor/).selectOption({ label: "Dr. Asha Verma (Demo)" });
  await page.getByRole("combobox", { name: /Add a medicine/ }).fill("cetirizine");
  await page.getByRole("option", { name: /^cetirizine 10 mg/i }).click();
  const row = page.locator("li[data-row]");
  await row.getByLabel("Frequency").fill("HS");
  await row.getByLabel("Days").fill("3");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForURL(/\/prescriptions\/(?!new)/);
  await expect(page.getByRole("button", { name: "Lock as printed" })).toHaveCount(0);
  const id = new URL(page.url()).pathname.split("/").pop();
  const response = await page.request.post(`/api/prescriptions/${id}/print`, { data: {} });
  expect(response.status()).toBe(403);
});

test("an admin cannot open prescriptions", async ({ page }) => {
  await signIn(page, "admin");
  await page.goto("/prescriptions/new?patientId=demo-patient-1");
  await expect(page).toHaveURL(/\/dashboard$/);
});
