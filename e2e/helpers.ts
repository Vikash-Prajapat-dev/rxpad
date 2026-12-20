import { expect, test as base, type Page } from "@playwright/test";

/** Every test also fails on an error thrown in the browser. */
export const test = base.extend<{ browserErrors: void }>({
  browserErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`${error.message} at ${page.url()}`));
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const PHONES = { admin: "9000000001", doctor: "9000000002", assistant: "9000000005" };

export async function signIn(page: Page, role: keyof typeof PHONES) {
  await page.goto("/login");
  // Named fields, so this works in either language.
  await page.locator("input[autocomplete=username]").fill(PHONES[role]);
  await page.locator("input[autocomplete=current-password]").fill("e2e-test-pass");
  await page.locator("input[autocomplete=current-password]").press("Enter");
  await page.waitForURL("**/dashboard");
}

export async function useHindi(page: Page, baseURL: string) {
  await page.context().addCookies([{ name: "locale", value: "hi", url: baseURL }]);
}
