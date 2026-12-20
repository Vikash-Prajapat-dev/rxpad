/** The clinic is in India, whatever time zone the server runs in. */
export const CLINIC_TIME_ZONE = "Asia/Kolkata";

/** "2026-12-20" for the given moment in the clinic. */
export const clinicDate = (at = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: CLINIC_TIME_ZONE }).format(at);

export const formatDate = (at: Date, locale: string) =>
  new Intl.DateTimeFormat(`${locale}-IN`, { dateStyle: "medium", timeZone: CLINIC_TIME_ZONE }).format(at);
