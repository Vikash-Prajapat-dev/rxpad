/** The public demo (DEMO_MODE=true): invented data, shared by every visitor. */
export const isDemo = () => process.env.DEMO_MODE === "true";

/** Public on purpose: it is printed on the demo's sign-in page. */
export const DEMO_PASSWORD = "rxpad-demo";

export const DEMO_ACCOUNTS = [
  { role: "DOCTOR", phone: "9000000002" },
  { role: "ASSISTANT", phone: "9000000005" },
  { role: "ADMIN", phone: "9000000001" },
] as const;

export const isDemoPhone = (phone: string) => isDemo() && /^900000000[1-5]$/.test(phone);
