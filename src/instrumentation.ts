/** Runs once when the server starts: anonymises old patients every six hours. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // The demo is reset every night, so there is nothing old to anonymise.
  if (process.env.DEMO_MODE === "true") return;
  const { startRetentionJob } = await import("@/lib/retention-job");
  startRetentionJob();
}
