/**
 * The site owner sees what each run costs. Owners are listed by user id in the
 * OWNER_USER_IDS variable (comma-separated, set in wrangler.jsonc). In local
 * development every signed-in user is an owner, so the cost screen can be checked.
 */
export function isOwner(userId: string | null | undefined): boolean {
  if (!userId) return false;
  const ids = (process.env.OWNER_USER_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (ids.includes(userId)) return true;
  return process.env.NODE_ENV === "development" && ids.length === 0;
}
