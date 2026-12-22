# Step 20: The customer door (notes)

**Done when:** "maine dukaan ka darwaza banaya: kaun andar aaye (sign in), WhatsApp number ka jorna, staff sirf balance dekhe, aur mahine ka hisaab sirf link se pakka ho; doosri dukaan ka data kabhi na dikhe, ye tests se saabit kiya."
*(founder, 13 Dec 2026; the co-founder's suggested line, which she accepted: "19 theek, 20 theek, 21 theek")*

> Built 13 December 2026 by the co-founder (Claude), on made-up companies and numbers only, while the founder answers questions one at a time. Nothing in this step is deployed yet: deploying needs her yes, and the WhatsApp part needs her own Meta developer account.

## What is built (made-up data)

- **One role table** (`venture/product/src/auth/roles.ts`). The door, the API, the WhatsApp door, the approval links and the MCP server all read it. Her contract "a" stands: only the owner acts. `staff` exists with no rights, so adding staff later is a one-line change plus a decision-log row.
- **Better Auth** (`src/auth/better-auth.ts`): email sign-in and the organization plugin (companies, members, invitations), with its tables in our own Neon (`migrations/007_better_auth.sql`). Better Auth 1.7.30 **generated** that SQL itself; it is not hand-written.
  - The tables: `user` (people), `session` (sign-ins, with the active company), `account` (password hashes), `verification` (email codes), `organization` (shops), `member` (who is in which shop, with which role), `invitation`.
  - The app role `ledger_app` may read only three columns of `member` (company, person, role), and nothing else of Better Auth. A test checks that it cannot read session tokens or password hashes.
  - It is installed with `legacy-peer-deps` (in `.npmrc`), because Better Auth lists an optional peer (SvelteKit) that conflicts with our test tool. We use neither SvelteKit nor that peer.
- **The tenant module** (`src/tenant/tenant.ts`): one function turns a request into (person, company, role). The company comes from the verified session only, and the role is re-checked in the database on every request (`src/tenant/authority-neon.ts`).
- **The small API** `/api/v1` (`src/api/v1.ts`): balances, pending, propose, confirm, and a WhatsApp link code. A company id in the URL, a header or the body is ignored or refused.
- **The WhatsApp door** (`src/channels/whatsapp/`):
  - the Meta signature (`X-Hub-Signature-256`) is checked first;
  - a number is linked to one member by a one-time code (6 digits, 10 minutes, one use, and only its hash is stored, `migrations/008_whatsapp.sql`);
  - an unlinked number gets only the invitation;
  - company and role come from the link;
  - the role is re-checked on every message;
  - each message id is handled once;
  - a photo without words is not guessed at (receipts are slice 1, which is out of scope);
  - each member has their own worker conversation (`company:<id>:member:<id>`), pinned on its first message, so one conversation can never serve two members.
- **Signed approval links** (`src/approvals/links.ts`, route `/approve`): an approval never comes from a chat reply.
  - The link is bound to the company, the person, the action and the close, and it expires in 3 days.
  - Opening it does nothing: the owner must be signed in and press "Theek hai".
  - Her role is re-checked at that moment, and the link works once.
  - The month-end summary now carries this link. "nahi" by chat still works, because refusing is not an approval.
- **Migrations 007 and 008 are applied to Neon dev** (13 Dec 2026, through the Neon connection). They are not applied to production.
- **Tests:** 128 pass, with 18 live Neon tests skipped here. The new ones:
  - `test/tenant/cross-tenant.test.ts` (8);
  - `test/whatsapp/whatsapp.test.ts` (13, including Postgres with forced RLS);
  - `test/tenant/approval-links.test.ts` (5).
- **Honest note:** these tests were written together with the code in one sitting, so "red first" was not shown. To see them fail, break `resolveTenant` (for example, return the company from a header) and run `npm test`.

## Pending (needs the founder)

- The role table talk-through (step 7 of the README), and her decision on the questions sent through the coordinator.
- A Meta developer app with the free test number, then the secrets on her screen only: `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_GRAPH_VERSION`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and `APPROVAL_LINK_SECRET`.
- Deploy (her yes), a sign-in page, and her own three break-in attempts (README step 6), recorded here.
- Not built yet: sending `owner_messages` out to WhatsApp, and the template for messages outside WhatsApp's 24-hour window (Meta must approve the template).

## Decisions

- **Role table (13 Dec 2026):** at first she chose "a" (only the owner acts). After the co-founder's counterpoint, she changed it to **"b": staff may see balances**, and only the owner sees and answers waiting entries. Built and tested: the role table, the API, the MCP tools, the review screen, and WhatsApp, where staff get a balances list built in code with no model call. 158 tests pass.
- **Approvals (13 Dec 2026, her "han"):** an entry is confirmed by "haan" on WhatsApp; the month-end close only through the signed link and "Theek hai", never by a chat reply. This was the co-founder's suggestion, which she accepted.

## Reflection

*(founder, 13 Dec 2026, in her own words)*

- What I learned: "kabhi jb owner mojood na ho to staff use ho skta hai"
- What was hard and how I got past it: "ye seekha k roles kaise kaam karte hain"
- What I will learn next on my own: "WhatsApp templates, ya Better Auth kaise chalta hai."

*(Recorded word for word, 13 Dec 2026. Her "next" line picks from the ideas the co-founder offered. Her answer to the "hard" question names what she learned rather than a difficulty, and is recorded as she gave it.)*

## Practice questions

**Score: 8 of 10.** Wrong: Q2 (Domain 4), Q3 (Domain 4). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 10
- Domains of the ones I missed:
