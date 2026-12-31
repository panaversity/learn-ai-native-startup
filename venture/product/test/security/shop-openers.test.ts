// Why: only people we invited may open a shop, whichever way they ask.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { withAuth } from "../../src/auth.ts";
import { mayOpenShops } from "../../src/openers.ts";
import { cookieFor } from "../people.ts";
import { demoShop, seed } from "../seed.ts";

const who = (email: string, emailVerified = true) => ({ email, emailVerified });

describe("who may open a shop", () => {
  it("nobody, until somebody is named", () => {
    for (const SHOP_OPENERS of [undefined, "", " , "]) expect(mayOpenShops({ SHOP_OPENERS }, who("a@example.com"))).toBe(false);
  });
  it("exactly the named, in any case, with an address they proved", () => {
    const list = { SHOP_OPENERS: "a@example.com, B@example.com" };
    expect(["A@example.com", "b@example.com", "c@example.com", "xa@example.com", "a@example.com.evil.example"].map((e) => mayOpenShops(list, who(e)))).toEqual([true, true, false, false, false]);
    expect(mayOpenShops(list, who("a@example.com", false))).toBe(false);
  });
  it("the sign-in library itself refuses, so no address of ours goes around it", async () => {
    const shop = await seed(demoShop());
    const headers = new Headers({ cookie: await cookieFor(shop.companyId, "olive") });
    const create = (SHOP_OPENERS: string) => withAuth({ ...env, SHOP_OPENERS } as Env, (auth) => auth.api.createOrganization({ headers, body: { name: "One more", slug: crypto.randomUUID(), currency: "PKR" } }));
    await expect(create("somebody@example.com")).rejects.toMatchObject({ statusCode: 403 });
    expect(await create("olive@example.com")).toMatchObject({ name: "One more" });
  });
});
