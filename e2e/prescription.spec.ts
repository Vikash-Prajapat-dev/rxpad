/**
 * The acceptance path from the spec: write a four-drug prescription, print it
 * in Hindi, then revise the printed prescription.
 */
import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./helpers";

const MEDICINES = [
  { search: "paracetamol", option: /^paracetamol 500 mg/i, frequency: "TDS", days: "3", timing: "AFTER_FOOD" },
  { search: "cetirizine", option: /^cetirizine 10 mg/i, frequency: "HS", days: "5", timing: "" },
  { search: "pantoprazole", option: /^pantoprazole 40 mg/i, frequency: "OD", days: "5", timing: "BEFORE_FOOD" },
  { search: "azithromycin", option: /^azithromycin 500 mg/i, frequency: "1-0-0", days: "3", timing: "" },
];

async function addMedicine(page: Page, medicine: (typeof MEDICINES)[number], index: number) {
  const picker = page.getByRole("combobox", { name: /Add a medicine/ });
  await picker.fill(medicine.search);
  await page.getByRole("option", { name: medicine.option }).click();
  const row = page.locator("li[data-row]").nth(index);
  await row.getByLabel("Frequency").fill(medicine.frequency);
  await row.getByLabel("Days").fill(medicine.days);
  await row.getByLabel("Timing").selectOption(medicine.timing);
}

async function lock(page: Page) {
  await page.getByRole("button", { name: "Lock as printed" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /^Lock (it|despite)/ }).click();
  await expect(page.getByText(/Locked on .*cannot be changed/)).toBeVisible();
}

test("write four medicines, print in Hindi, then revise", async ({ page }) => {
  await signIn(page, "doctor");
  const started = Date.now();

  await page.goto("/patients");
  await page.locator("input[name=q]").fill("Diya");
  await page.locator("input[name=q]").press("Enter");
  await page.getByRole("link", { name: /Diya Sampleton/ }).click();
  await page.getByRole("link", { name: "New prescription" }).click();

  await page.getByLabel("Diagnosis").fill("Upper respiratory infection");
  for (const [index, medicine] of MEDICINES.entries()) await addMedicine(page, medicine, index);
  await page.getByLabel("Advice").fill("Drink plenty of fluids.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForURL(/\/prescriptions\/(?!new)/);
  await lock(page);

  // The spec's target for a person is two minutes; a script is only a floor.
  expect(Date.now() - started).toBeLessThan(120_000);
  const original = new URL(page.url()).pathname;

  await page.getByRole("link", { name: "Print", exact: true }).click();
  await page.getByRole("link", { name: "हिन्दी" }).click();
  const sheet = page.locator("main.sheet");
  await expect(sheet).toHaveAttribute("lang", "hi");
  await expect(sheet.locator(".sheet-medicines > li")).toHaveCount(4);
  for (const name of ["PARACETAMOL", "CETIRIZINE", "PANTOPRAZOLE", "AZITHROMYCIN"]) {
    await expect(sheet).toContainText(name);
  }
  // Directions in Hindi and English, in words and not as codes.
  await expect(sheet).toContainText("दिन में तीन बार");
  await expect(sheet).toContainText(/three times a day/i);
  await expect(sheet).not.toContainText("TDS");

  await page.goto(original);
  await page.getByRole("button", { name: "Revise (new version)" }).click();
  await page.waitForURL((url) => url.pathname !== original);
  const first = page.locator("li[data-row]").first();
  await first.getByLabel("Days").fill("5");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved.")).toBeVisible();
  await lock(page);
  const revision = new URL(page.url()).pathname;

  await page.goto(`${revision}/print`);
  await expect(page.locator(".sheet-banner")).toContainText("Revised");
  await page.goto(original);
  await expect(page.getByText("A newer version replaced this prescription")).toBeVisible();

  // A printed prescription is refused by the server too, not only by the screen.
  const response = await page.request.patch(`/api${original}`, {
    data: { updatedAt: new Date().toISOString(), items: [] },
  });
  expect(response.status()).toBe(409);
});
