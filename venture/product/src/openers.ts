// Why: in the pilot only people we invited may open a shop. Anybody else could use up what the AI may cost for all shops together.
// The founder's decision of 2026-12-31. An invitation into a shop that exists is another thing, and needs nothing from here.

/** `SHOP_OPENERS` holds their email addresses, with commas between. It is a secret, since they are people's. Empty: nobody may. "*": anybody, for tests and the demo. */
export function mayOpenShops(env: { SHOP_OPENERS?: string }, user: { email: string; emailVerified: boolean }): boolean {
  const list = (env.SHOP_OPENERS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return list.includes("*") || (user.emailVerified && list.includes(user.email.toLowerCase()));
}
