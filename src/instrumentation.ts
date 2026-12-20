/** Runs once when the server starts: anonymises old patients every six hours. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startRetentionJob } = await import("@/lib/retention-job");
  startRetentionJob();
}
