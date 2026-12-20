import { audit } from "@/lib/audit";
import { anonymiseOldPatients, retentionDays } from "@/lib/retention";

const EVERY = 6 * 60 * 60 * 1000;

export function startRetentionJob() {
  const days = retentionDays(process.env.RETENTION_DAYS);
  if (days === null) {
    console.warn("RETENTION_DAYS is not a whole number of 30 or more: patients are not anonymised.");
    return;
  }
  const run = async () => {
    try {
      const ids = await anonymiseOldPatients(days);
      for (const id of ids) await audit(null, "patient.anonymise", "patient", id, { days });
      if (ids.length > 0) console.log(`Anonymised ${ids.length} patient(s) with nothing new for ${days} days.`);
    } catch (error) {
      console.error("Anonymising failed", error);
    }
  };
  setTimeout(run, 60_000).unref();
  setInterval(run, EVERY).unref();
}
