/** The address people use for this installation (links and QR codes). */
export function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercel ? `https://${vercel}` : "http://localhost:3005";
}

/** The public repository. Vercel says which one it built from. */
export function repoUrl() {
  if (process.env.REPO_URL) return process.env.REPO_URL;
  const { VERCEL_GIT_REPO_OWNER: owner, VERCEL_GIT_REPO_SLUG: slug } = process.env;
  return owner && slug ? `https://github.com/${owner}/${slug}` : "https://github.com/Vikash-Prajapat-dev/rxpad";
}
